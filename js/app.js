(function () {
  'use strict';

  const STORAGE_KEY = 'daily_drink_calc_v3';
  const calc = window.DrinkCalc;
  if (!calc) return;

  const DRINK_ORDER = ['latte', 'milk_tea', 'yuanyang', 'kids_milk'];

  const state = loadState();
  let activeSheetDrinkId = null;
  const drinkCards = new Map();

  const el = {
    offlineBadge: document.getElementById('offlineBadge'),
    customTargetForm: document.getElementById('customTargetForm'),
    customTargetInput: document.getElementById('customTargetInput'),
    targetPresetGroup: document.getElementById('targetPresetGroup'),
    shareModeRow: document.getElementById('shareModeRow'),
    shareModeGroup: document.getElementById('shareModeGroup'),
    drinkCardGrid: document.getElementById('drinkCardGrid'),
    // 分頁
    pages: {
      drinks: document.getElementById('pageDrinks'),
      urgent: document.getElementById('pageUrgent'),
      guide: document.getElementById('pageGuide')
    },
    navButtons: document.querySelectorAll('.nav-btn'),
    // 熱萃急冷分頁
    urgentHeading: document.getElementById('urgentHeading'),
    urgentTargetTag: document.getElementById('urgentTargetTag'),
    urgentDrinkGroup: document.getElementById('urgentDrinkGroup'),
    urgentMethodGroup: document.getElementById('urgentMethodGroup'),
    urgentTuneBox: document.getElementById('urgentTuneBox'),
    urgentCoffeeRow: document.getElementById('urgentCoffeeRow'),
    urgentCoffeeGroup: document.getElementById('urgentCoffeeGroup'),
    urgentRichRow: document.getElementById('urgentRichRow'),
    urgentRichGroup: document.getElementById('urgentRichGroup'),
    urgentResultCard: document.getElementById('urgentResultCard'),
    // 飲品詳情底部抽屜
    drinkSheet: document.getElementById('drinkSheet'),
    sheetTitle: document.getElementById('sheetTitle'),
    sheetSubtitle: document.getElementById('sheetSubtitle'),
    sheetCloseBtn: document.getElementById('sheetCloseBtn'),
    sheetTuneBox: document.getElementById('sheetTuneBox'),
    sheetUrgentBtn: document.getElementById('sheetUrgentBtn'),
    sheetCoffeeRow: document.getElementById('sheetCoffeeRow'),
    sheetCoffeeGroup: document.getElementById('sheetCoffeeGroup'),
    sheetTeaBagRow: document.getElementById('sheetTeaBagRow'),
    sheetTeaBagGroup: document.getElementById('sheetTeaBagGroup'),
    sheetRichRow: document.getElementById('sheetRichRow'),
    sheetRichGroup: document.getElementById('sheetRichGroup'),
    sheetKidsServingsRow: document.getElementById('sheetKidsServingsRow'),
    sheetKidsServingsGroup: document.getElementById('sheetKidsServingsGroup'),
    sheetKidsIceRow: document.getElementById('sheetKidsIceRow'),
    sheetKidsIceGroup: document.getElementById('sheetKidsIceGroup'),
    sheetResultContent: document.getElementById('sheetResultContent')
  };

  function defaultState() {
    return {
      page: 'drinks',
      targetMl: 800,
      shareMode: 'solo',
      prefs: {
        latte: { coffeeG: 2, richerMilk: false },
        milk_tea: { teaBags: 2, richerMilk: false },
        yuanyang: { coffeeG: 2, richerMilk: false },
        kids_milk: { kidsServings: 1, kidsIce: false }
      },
      urgentDrinkId: 'yuanyang',
      urgentMode: 'hot_powder'
    };
  }

  function loadState() {
    const base = defaultState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const restored = {
        page: ['drinks', 'urgent', 'guide'].indexOf(parsed.page) >= 0 ? parsed.page : base.page,
        targetMl: calc.clampTargetMl(parsed.targetMl),
        shareMode: parsed.shareMode === 'share_two' ? 'share_two' : 'solo',
        prefs: {
          latte: Object.assign({}, base.prefs.latte, parsed.prefs && parsed.prefs.latte),
          milk_tea: Object.assign({}, base.prefs.milk_tea, parsed.prefs && parsed.prefs.milk_tea),
          yuanyang: Object.assign({}, base.prefs.yuanyang, parsed.prefs && parsed.prefs.yuanyang),
          kids_milk: Object.assign({}, base.prefs.kids_milk, parsed.prefs && parsed.prefs.kids_milk)
        },
        urgentDrinkId: parsed.urgentDrinkId === 'milk_tea' ? 'milk_tea' : 'yuanyang',
        urgentMode: parsed.urgentMode === 'hot_fresh_milk' ? 'hot_fresh_milk' : 'hot_powder'
      };
      delete restored.prefs.milk_tea.brewMode;
      delete restored.prefs.yuanyang.brewMode;
      return restored;
    } catch (_) {
      return base;
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function createBtn(text, attrs, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    Object.keys(attrs).forEach(function (k) {
      btn.setAttribute(k, attrs[k]);
    });
    btn.addEventListener('click', onClick);
    return btn;
  }

  function getRecipeForDrink(drinkId, brewMode = 'cold') {
    const pref = state.prefs[drinkId] || {};
    return calc.calculateRecipe({
      targetMl: state.targetMl,
      drinkId: drinkId,
      shareMode: state.shareMode,
      brewMode,
      coffeeG: pref.coffeeG,
      teaBags: pref.teaBags,
      richerMilk: pref.richerMilk,
      kidsServings: pref.kidsServings,
      kidsIce: pref.kidsIce
    });
  }

  function buildResultFragment(res) {
    const frag = document.createDocumentFragment();

    // 900 ml 搖搖杯防溢校核條
    const fillBox = document.createElement('div');
    fillBox.className = 'fill-box';
    fillBox.setAttribute('data-level', res.fill.level);

    const fillTop = document.createElement('div');
    fillTop.className = 'fill-top';
    const fillStatus = document.createElement('span');
    fillStatus.className = 'fill-status';
    fillStatus.textContent = res.fill.label;
    const fillRatio = document.createElement('span');
    fillRatio.className = 'fill-ratio';
    fillRatio.textContent = res.fill.withIceMl + ' / ' + res.fill.shakerMl + ' ml（' + res.fill.fillPct + '%）';
    fillTop.appendChild(fillStatus);
    fillTop.appendChild(fillRatio);

    const fillTrack = document.createElement('div');
    fillTrack.className = 'fill-track';
    fillTrack.setAttribute('aria-hidden', 'true');
    const fillBar = document.createElement('div');
    fillBar.className = 'fill-bar';
    fillBar.style.width = Math.min(100, res.fill.fillPct) + '%';
    const fillMark = document.createElement('div');
    fillMark.className = 'fill-mark';
    fillMark.style.left = calc.CONFIG.fillThresholds.safeMaxPct + '%';
    fillTrack.appendChild(fillBar);
    fillTrack.appendChild(fillMark);

    const fillAdvice = document.createElement('p');
    fillAdvice.className = 'fill-advice';
    fillAdvice.textContent = res.fill.advice;

    fillBox.appendChild(fillTop);
    fillBox.appendChild(fillTrack);
    fillBox.appendChild(fillAdvice);

    // 大字配比清單
    const ul = document.createElement('ul');
    ul.className = 'recipe-list';
    res.items.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'recipe-row';

      const left = document.createElement('div');
      left.className = 'recipe-left';
      const label = document.createElement('span');
      label.className = 'recipe-label';
      label.textContent = item.label;
      const note = document.createElement('span');
      note.className = 'recipe-note';
      note.textContent = item.note;
      left.appendChild(label);
      left.appendChild(note);

      const val = document.createElement('span');
      val.className = 'recipe-value';
      li.classList.toggle('recipe-row-long', /[＋]/.test(item.value));
      val.textContent = item.value;

      li.appendChild(left);
      li.appendChild(val);
      ul.appendChild(li);
    });
    if (res.fill.level === 'safe') {
      frag.append(ul, fillBox);
    } else {
      frag.append(fillBox, ul);
    }

    // 沖泡步驟
    const stepsBox = document.createElement('div');
    stepsBox.className = 'steps-box';
    const stepsTitle = document.createElement('h3');
    stepsTitle.className = 'steps-title';
    stepsTitle.textContent = '沖泡順序';
    const ol = document.createElement('ol');
    ol.className = 'steps-list';
    res.steps.forEach(function (s) {
      const li = document.createElement('li');
      li.textContent = s;
      ol.appendChild(li);
    });
    stepsBox.appendChild(stepsTitle);
    stepsBox.appendChild(ol);
    frag.appendChild(stepsBox);

    return frag;
  }

  function extractCardMetrics(res) {
    const map = {};
    res.items.forEach(function (it) { map[it.key] = it.value; });

    const metrics = [];
    function add(label, key) {
      if (!map[key]) return;
      const value = map[key].replace('分杯各補 ', '各 ').replace(/(\d+)～(\d+) g/, '$1–$2\u202fg');
      metrics.push({ k: label, v: value });
    }

    add(res.drink.hasTea ? '冷泡紅茶' : '冰開水', 'liquid');
    add('奶粉', 'powder');
    add('咖啡粉', 'coffee');
    add('冰塊', 'ice');
    return metrics;
  }

  function renderNavAndPages() {
    Object.keys(el.pages).forEach(function (key) {
      el.pages[key].hidden = key !== state.page;
    });
    el.navButtons.forEach(function (btn) {
      const isCurrent = btn.getAttribute('data-nav') === state.page;
      if (isCurrent) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  function renderDrinksPage() {
    const target = calc.clampTargetMl(state.targetMl);
    state.targetMl = target;

    const shareModes = calc.getAvailableShareModes(target, 'yuanyang');
    if (shareModes.length === 0 && state.shareMode === 'share_two') {
      setShareMode('solo');
    }

    el.targetPresetGroup.querySelectorAll('.chip').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-target')) === target));
    });

    el.shareModeRow.hidden = shareModes.length === 0;
    shareModes.forEach(function (mode) {
      let button = el.shareModeGroup.querySelector('[data-share="' + mode.id + '"]');
      if (!button) {
        button = createBtn(mode.label, { class: 'seg-btn', 'data-share': mode.id }, function () {
          if (state.shareMode === mode.id) return;
          setShareMode(mode.id);
          saveState();
          renderAll();
        });
        el.shareModeGroup.appendChild(button);
      }
      button.setAttribute('aria-pressed', String(mode.id === state.shareMode));
    });

    DRINK_ORDER.forEach(function (drinkId) {
      const res = getRecipeForDrink(drinkId);
      const metrics = extractCardMetrics(res);

      let card = drinkCards.get(drinkId);
      if (!card) {
        const item = document.createElement('li');
        card = createBtn('', {
          class: 'drink-card',
          'data-open-drink': drinkId,
          'aria-haspopup': 'dialog',
          'aria-labelledby': 'title-' + drinkId,
          'aria-describedby': 'metrics-' + drinkId + ' volume-' + drinkId + ' mode-' + drinkId
        }, function () {
          openSheet(drinkId);
        });
        item.appendChild(card);
        el.drinkCardGrid.appendChild(item);
        drinkCards.set(drinkId, card);
      }

      const top = document.createElement('span');
      top.className = 'drink-card-top';
      const title = document.createElement('span');
      title.className = 'drink-card-title';
      title.id = 'title-' + drinkId;
      title.textContent = res.drink.shortName === '純牛奶' ? '純牛奶' : res.drink.name;
      const pct = document.createElement('span');
      pct.className = 'drink-card-pct';
      pct.id = 'volume-' + drinkId;
      pct.setAttribute('data-level', res.fill.level);
      const volume = res.fill.finishPerCupMl
        ? '各約 ' + res.fill.finishPerCupMl + ' ml'
        : '約 ' + res.fill.withIceMl + ' ml';
      pct.textContent = res.fill.level === 'safe'
        ? volume
        : (res.fill.level === 'caution' ? '杯量偏滿' : '易溢出');
      top.appendChild(title);
      top.appendChild(pct);

      const grid = document.createElement('span');
      grid.className = 'drink-card-metrics';
      grid.id = 'metrics-' + drinkId;
      metrics.forEach(function (m) {
        const box = document.createElement('span');
        box.className = 'mini-metric';
        const k = document.createElement('span');
        k.className = 'mini-metric-k';
        k.textContent = m.k;
        const v = document.createElement('span');
        v.className = 'mini-metric-v';
        v.textContent = m.v;
        box.appendChild(k);
        box.appendChild(v);
        grid.appendChild(box);
      });

      const foot = document.createElement('span');
      foot.className = 'drink-card-foot';
      const modeHint = document.createElement('span');
      modeHint.id = 'mode-' + drinkId;
      if (drinkId === 'kids_milk') {
        modeHint.textContent = res.controls.kidsServings === 2 ? '2 份・分 2 杯' : '小朋友 1 份';
      } else if (res.shareMode === 'share_two') {
        modeHint.textContent = '搖勻後分 2 杯';
      } else {
        modeHint.textContent = res.drink.hasTea ? '冷泡' : '冷水直沖';
      }
      const cta = document.createElement('span');
      cta.className = 'drink-card-cta';
      cta.textContent = '›';
      cta.setAttribute('aria-hidden', 'true');
      foot.append(modeHint, cta);

      card.replaceChildren(top, grid, foot);
    });
  }

  function renderUrgentPage() {
    const shareText = (calc.supportsShareMode(state.targetMl, 'yuanyang') && state.shareMode === 'share_two')
      ? '2 人分著喝'
      : '1 人獨享';
    el.urgentTargetTag.textContent = '配方杯量 ' + state.targetMl + ' ml・' + shareText;

    el.urgentDrinkGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-urgent-drink') === state.urgentDrinkId));
    });
    el.urgentMethodGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-urgent-mode') === state.urgentMode));
    });

    const res = getRecipeForDrink(state.urgentDrinkId, state.urgentMode);
    const pref = state.prefs[state.urgentDrinkId];
    const focusedOption = document.activeElement?.dataset.urgentOption;

    if (res.controls.coffeeOptions.length > 0) {
      el.urgentCoffeeRow.hidden = false;
      el.urgentCoffeeGroup.innerHTML = '';
      res.controls.coffeeOptions.forEach(function (opt) {
        const btn = createBtn(opt.label, {
          class: 'seg-btn',
          'data-urgent-option': 'coffee-' + opt.value,
          'aria-pressed': String(opt.value === res.controls.selectedCoffeeG)
        }, function () {
          pref.coffeeG = opt.value;
          saveState();
          renderAll();
        });
        el.urgentCoffeeGroup.appendChild(btn);
      });
    } else {
      el.urgentCoffeeRow.hidden = true;
    }

    el.urgentRichRow.hidden = !res.controls.showRicherMilk;
    if (res.controls.showRicherMilk) {
      el.urgentRichGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
        const isRich = btn.getAttribute('data-urgent-rich') === 'true';
        btn.setAttribute('aria-pressed', String(isRich === Boolean(res.controls.richerMilk)));
      });
    }

    const anyUrgentTune = !el.urgentCoffeeRow.hidden || !el.urgentRichRow.hidden;
    el.urgentTuneBox.hidden = !anyUrgentTune;
    if (!anyUrgentTune) el.urgentTuneBox.open = false;

    el.urgentResultCard.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'bar-head';
    const h = document.createElement('h2');
    h.textContent = res.title;
    head.appendChild(h);
    el.urgentResultCard.appendChild(head);
    el.urgentResultCard.appendChild(buildResultFragment(res));

    if (focusedOption) {
      el.urgentTuneBox.querySelector('[data-urgent-option="' + focusedOption + '"]')?.focus({ preventScroll: true });
    }
  }

  function renderSheet() {
    if (!activeSheetDrinkId) return;

    const drinkId = activeSheetDrinkId;
    const pref = state.prefs[drinkId];
    const res = getRecipeForDrink(drinkId);

    el.sheetTitle.textContent = res.title;
    el.sheetSubtitle.textContent = res.subtitle;

    el.sheetUrgentBtn.hidden = !res.drink.supportsHotUrgent;

    const focusedOption = document.activeElement?.dataset.recipeOption;
    if (res.controls.coffeeOptions.length > 0) {
      el.sheetCoffeeRow.hidden = false;
      el.sheetCoffeeGroup.innerHTML = '';
      res.controls.coffeeOptions.forEach(function (opt) {
        const btn = createBtn(opt.label, {
          class: 'seg-btn',
          'data-recipe-option': 'coffee-' + opt.value,
          'aria-pressed': String(opt.value === res.controls.selectedCoffeeG)
        }, function () {
          pref.coffeeG = opt.value;
          saveState();
          renderAll();
        });
        el.sheetCoffeeGroup.appendChild(btn);
      });
    } else {
      el.sheetCoffeeRow.hidden = true;
    }

    if (res.controls.teaBagOptions.length > 0) {
      el.sheetTeaBagRow.hidden = false;
      el.sheetTeaBagGroup.innerHTML = '';
      res.controls.teaBagOptions.forEach(function (opt) {
        const btn = createBtn(opt.label, {
          class: 'seg-btn',
          'data-recipe-option': 'tea-' + opt.value,
          'aria-pressed': String(opt.value === res.controls.selectedTeaBags)
        }, function () {
          pref.teaBags = opt.value;
          saveState();
          renderAll();
        });
        el.sheetTeaBagGroup.appendChild(btn);
      });
    } else {
      el.sheetTeaBagRow.hidden = true;
    }

    el.sheetRichRow.hidden = !res.controls.showRicherMilk;
    if (res.controls.showRicherMilk) {
      el.sheetRichGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
        const isRich = btn.getAttribute('data-rich') === 'true';
        btn.setAttribute('aria-pressed', String(isRich === Boolean(res.controls.richerMilk)));
      });
    }

    el.sheetKidsServingsRow.hidden = !res.controls.showKidsServings;
    if (res.controls.showKidsServings) {
      el.sheetKidsServingsGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
        const val = Number(btn.getAttribute('data-kids-servings'));
        btn.setAttribute('aria-pressed', String(val === res.controls.kidsServings));
      });
    }

    el.sheetKidsIceRow.hidden = !res.controls.showKidsIce;
    if (res.controls.showKidsIce) {
      el.sheetKidsIceGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
        const hasIce = btn.getAttribute('data-kids-ice') === 'true';
        btn.setAttribute('aria-pressed', String(hasIce === Boolean(res.controls.kidsIce)));
      });
    }

    const anyTune = !el.sheetCoffeeRow.hidden || !el.sheetTeaBagRow.hidden || !el.sheetRichRow.hidden || !el.sheetKidsServingsRow.hidden || !el.sheetKidsIceRow.hidden;
    el.sheetTuneBox.hidden = !anyTune;

    el.sheetResultContent.replaceChildren(buildResultFragment(res));
    if (focusedOption) {
      el.sheetTuneBox.querySelector('[data-recipe-option="' + focusedOption + '"]')?.focus({ preventScroll: true });
    }
  }

  function openSheet(drinkId) {
    activeSheetDrinkId = drinkId;
    el.sheetTuneBox.open = false;
    renderSheet();
    el.drinkSheet.showModal();
    document.body.classList.add('sheet-open');
    el.drinkSheet.querySelector('.sheet-body').scrollTop = 0;
  }

  function closeSheet() {
    if (!activeSheetDrinkId) return;
    const card = drinkCards.get(activeSheetDrinkId);
    activeSheetDrinkId = null;
    el.drinkSheet.close();
    document.body.classList.remove('sheet-open');
    card.focus({ preventScroll: true });
  }

  function renderAll() {
    renderNavAndPages();
    renderDrinksPage();
    renderUrgentPage();
    renderSheet();
  }

  function showPage(page) {
    closeSheet();
    state.page = page;
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ==================== 事件綁定 ====================
  el.navButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      showPage(btn.dataset.nav);
    });
  });

  function setShareMode(mode) {
    state.shareMode = mode;
    // 分開記住單人配方，切換為兩人時預設使用雙份。
    if (mode === 'share_two') {
      for (const id of ['latte', 'yuanyang']) {
        const pref = state.prefs[id];
        pref.soloCoffeeG = pref.coffeeG;
        pref.coffeeG = pref.shareCoffeeG ?? 4;
      }
    } else {
      for (const id of ['latte', 'yuanyang']) {
        const pref = state.prefs[id];
        pref.shareCoffeeG = pref.coffeeG;
        pref.coffeeG = pref.soloCoffeeG ?? 2;
      }
    }
  }

  function setTarget(target) {
    if (target === state.targetMl) return;
    state.targetMl = target;
    if (state.shareMode === 'share_two' && !calc.supportsShareMode(target, 'yuanyang')) {
      setShareMode('solo');
    }
    saveState();
    renderAll();
  }

  el.targetPresetGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    setTarget(Number(btn.getAttribute('data-target')));
    el.customTargetInput.value = String(state.targetMl);
  });

  el.customTargetForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const value = el.customTargetInput.valueAsNumber;
    if (Number.isFinite(value)) setTarget(calc.clampTargetMl(value));
    el.customTargetInput.value = String(state.targetMl);
    el.customTargetInput.blur();
  });
  el.customTargetInput.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      el.customTargetInput.value = String(state.targetMl);
      el.customTargetInput.blur();
    }
  });

  el.urgentDrinkGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.urgentDrinkId = btn.getAttribute('data-urgent-drink');
    saveState();
    renderUrgentPage();
  });

  el.urgentMethodGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.urgentMode = btn.getAttribute('data-urgent-mode');
    saveState();
    renderUrgentPage();
  });

  el.urgentRichGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    state.prefs[state.urgentDrinkId].richerMilk = btn.getAttribute('data-urgent-rich') === 'true';
    saveState();
    renderAll();
  });

  el.sheetUrgentBtn.addEventListener('click', function () {
    state.urgentDrinkId = activeSheetDrinkId;
    showPage('urgent');
    el.urgentHeading.focus({ preventScroll: true });
  });

  el.sheetRichGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !activeSheetDrinkId) return;
    state.prefs[activeSheetDrinkId].richerMilk = btn.getAttribute('data-rich') === 'true';
    saveState();
    renderAll();
  });

  el.sheetKidsServingsGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !activeSheetDrinkId) return;
    state.prefs[activeSheetDrinkId].kidsServings = Number(btn.getAttribute('data-kids-servings')) === 2 ? 2 : 1;
    saveState();
    renderAll();
  });

  el.sheetKidsIceGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !activeSheetDrinkId) return;
    state.prefs[activeSheetDrinkId].kidsIce = btn.getAttribute('data-kids-ice') === 'true';
    saveState();
    renderAll();
  });

  el.sheetCloseBtn.addEventListener('click', closeSheet);
  el.drinkSheet.addEventListener('click', function (event) {
    if (event.target === el.drinkSheet) closeSheet();
  });
  el.drinkSheet.addEventListener('cancel', function (event) {
    event.preventDefault();
    closeSheet();
  });

  const isStandalone = document.documentElement.dataset.standalone === 'true' || window.location.protocol === 'file:';

  function updateOnlineBadge() {
    const ready = Boolean(navigator.serviceWorker?.controller);
    el.offlineBadge.hidden = !isStandalone && !ready && navigator.onLine;
    if (isStandalone) {
      el.offlineBadge.textContent = '單檔離線版';
    } else if (ready) {
      el.offlineBadge.textContent = navigator.onLine ? '離線就緒' : '離線使用中';
    } else {
      el.offlineBadge.textContent = '目前無網路';
    }
  }

  window.addEventListener('online', updateOnlineBadge);
  window.addEventListener('offline', updateOnlineBadge);
  updateOnlineBadge();

  if (!isStandalone && 'serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener('controllerchange', updateOnlineBadge);
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function (error) {
        console.warn('無法準備離線快取', error);
      });
    });
  }

  el.customTargetInput.value = String(state.targetMl);
  renderAll();
})();
