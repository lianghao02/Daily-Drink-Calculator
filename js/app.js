(function () {
  'use strict';

  const STORAGE_KEY = 'daily_drink_calc_v3';
  const calc = window.DrinkCalc;
  if (!calc) return;

  const DRINK_ORDER = ['latte', 'milk_tea', 'yuanyang', 'kids_milk'];

  const state = loadState();
  let activeSheetDrinkId = null;

  const el = {
    offlineBadge: document.getElementById('offlineBadge'),
    customTargetInput: document.getElementById('customTargetInput'),
    targetPresetGroup: document.getElementById('targetPresetGroup'),
    shareModeRow: document.getElementById('shareModeRow'),
    shareModeGroup: document.getElementById('shareModeGroup'),
    targetSummaryHint: document.getElementById('targetSummaryHint'),
    drinkCardGrid: document.getElementById('drinkCardGrid'),
    // 分頁
    pages: {
      drinks: document.getElementById('pageDrinks'),
      urgent: document.getElementById('pageUrgent'),
      guide: document.getElementById('pageGuide')
    },
    navButtons: document.querySelectorAll('.nav-btn'),
    // 熱萃急冷分頁
    urgentTargetTag: document.getElementById('urgentTargetTag'),
    urgentDrinkGroup: document.getElementById('urgentDrinkGroup'),
    urgentMethodGroup: document.getElementById('urgentMethodGroup'),
    urgentResultCard: document.getElementById('urgentResultCard'),
    // 飲品詳情底部抽屜
    sheetBackdrop: document.getElementById('sheetBackdrop'),
    sheetTitle: document.getElementById('sheetTitle'),
    sheetSubtitle: document.getElementById('sheetSubtitle'),
    sheetCloseBtn: document.getElementById('sheetCloseBtn'),
    sheetTuneBox: document.getElementById('sheetTuneBox'),
    sheetBrewRow: document.getElementById('sheetBrewRow'),
    sheetBrewGroup: document.getElementById('sheetBrewGroup'),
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
        milk_tea: { brewMode: 'cold', teaBags: 2, richerMilk: false },
        yuanyang: { brewMode: 'cold', coffeeG: 2, richerMilk: false },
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
      return {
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

  function getRecipeForDrink(drinkId, overrides) {
    const pref = state.prefs[drinkId] || {};
    const params = Object.assign({
      targetMl: state.targetMl,
      drinkId: drinkId,
      shareMode: state.shareMode,
      brewMode: pref.brewMode || 'cold',
      coffeeG: pref.coffeeG,
      teaBags: pref.teaBags,
      richerMilk: pref.richerMilk,
      kidsServings: pref.kidsServings,
      kidsIce: pref.kidsIce
    }, overrides || {});
    return calc.calculateRecipe(params);
  }

  function buildResultFragment(res) {
    const frag = document.createDocumentFragment();

    if (res.badges && res.badges.length) {
      const badgeWrap = document.createElement('div');
      badgeWrap.className = 'result-badges';
      res.badges.forEach(function (text) {
        const span = document.createElement('span');
        span.className = 'info-badge';
        span.textContent = text;
        badgeWrap.appendChild(span);
      });
      frag.appendChild(badgeWrap);
    }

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
    fillMark.title = '900 ml 搖搖杯安全線 85%';
    fillTrack.appendChild(fillBar);
    fillTrack.appendChild(fillMark);

    const fillAdvice = document.createElement('p');
    fillAdvice.className = 'fill-advice';
    fillAdvice.textContent = res.fill.advice;

    fillBox.appendChild(fillTop);
    fillBox.appendChild(fillTrack);
    fillBox.appendChild(fillAdvice);
    frag.appendChild(fillBox);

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
      val.textContent = item.value;

      li.appendChild(left);
      li.appendChild(val);
      ul.appendChild(li);
    });
    frag.appendChild(ul);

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

    if (res.brewMode === 'hot_fresh_milk') {
      return [
        { k: '熱萃茶', v: (map.hot_tea || '').replace(' 熱水 ＋ ', '+') },
        { k: '冰鮮奶', v: map.fresh_milk || '150 ml' },
        { k: '咖啡粉', v: map.coffee || '不加' },
        { k: '急冷冰', v: map.chill_ice || '' }
      ];
    }
    if (res.brewMode === 'hot_powder') {
      return [
        { k: '熱萃茶', v: (map.hot_tea || '').replace(' 熱水 ＋ ', '+') },
        { k: '奶粉', v: map.powder || '30 g' },
        { k: '咖啡粉', v: map.coffee || '不加' },
        { k: '補冰', v: (map.lock_ice || '').replace('分杯各補 ', '各 ').replace('～', '-').replace(/(\d+-\d+)\s*g/, '$1g') }
      ];
    }
    return [
      { k: res.drink.hasTea ? '冷泡紅茶' : '冰開水', v: map.liquid || '—' },
      { k: '紅牛奶粉', v: map.powder || '—' },
      { k: '咖啡粉', v: map.coffee || '不加' },
      { k: '冰塊', v: (map.ice || '不加冰').replace('分杯各補 ', '各 ').replace('～', '-').replace(/(\d+-\d+)\s*g/, '$1g') }
    ];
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
    if (shareModes.length === 0) {
      state.shareMode = 'solo';
    }

    if (document.activeElement !== el.customTargetInput) {
      el.customTargetInput.value = String(target);
    }

    el.targetPresetGroup.querySelectorAll('.chip').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(Number(btn.getAttribute('data-target')) === target));
    });

    if (shareModes.length > 0) {
      el.shareModeRow.hidden = false;
      el.shareModeGroup.innerHTML = '';
      shareModes.forEach(function (m) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'seg-btn seg-btn-stack';
        btn.setAttribute('aria-pressed', String(m.id === state.shareMode));

        const mainTxt = document.createElement('span');
        mainTxt.className = 'seg-main';
        mainTxt.textContent = m.label;
        const subTxt = document.createElement('span');
        subTxt.className = 'seg-sub';
        subTxt.textContent = m.desc;
        btn.appendChild(mainTxt);
        btn.appendChild(subTxt);

        btn.addEventListener('click', function () {
          state.shareMode = m.id;
          if (m.id === 'solo') {
            state.prefs.latte.coffeeG = 2;
            state.prefs.yuanyang.coffeeG = 2;
          } else {
            state.prefs.latte.coffeeG = 4;
            state.prefs.yuanyang.coffeeG = 4;
          }
          saveState();
          renderAll();
        });
        el.shareModeGroup.appendChild(btn);
      });
    } else {
      el.shareModeRow.hidden = true;
    }

    el.targetSummaryHint.textContent = shareModes.length > 0
      ? ('預計泡 ' + target + ' ml・' + (state.shareMode === 'share_two' ? '2 人分 2 杯' : '1 人獨享'))
      : ('預計泡 ' + target + ' ml・1 人飲用');

    el.drinkCardGrid.innerHTML = '';
    DRINK_ORDER.forEach(function (drinkId) {
      const res = getRecipeForDrink(drinkId);
      const metrics = extractCardMetrics(res);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'drink-card';
      card.setAttribute('role', 'listitem');
      card.setAttribute('data-open-drink', drinkId);
      card.setAttribute('aria-label', '查看' + res.drink.name + '詳細配比與沖泡步驟');

      const top = document.createElement('div');
      top.className = 'drink-card-top';
      const title = document.createElement('span');
      title.className = 'drink-card-title';
      title.textContent = res.drink.shortName === '純牛奶' ? '純牛奶' : res.drink.name;
      const pct = document.createElement('span');
      pct.className = 'drink-card-pct';
      pct.setAttribute('data-level', res.fill.level);
      pct.textContent = res.fill.level === 'danger'
        ? '易溢 ' + res.fill.fillPct + '%'
        : '約 ' + res.fill.withIceMl + 'ml';
      top.appendChild(title);
      top.appendChild(pct);

      const grid = document.createElement('div');
      grid.className = 'drink-card-metrics';
      metrics.forEach(function (m) {
        const box = document.createElement('div');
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

      const foot = document.createElement('div');
      foot.className = 'drink-card-foot';
      const modeHint = document.createElement('span');
      if (drinkId === 'kids_milk') {
        modeHint.textContent = res.controls.kidsServings === 2 ? '2 份乳品（分 2 杯）' : '固定 1 份乳品';
      } else if (res.brewMode !== 'cold') {
        modeHint.textContent = res.brewMode === 'hot_fresh_milk' ? '急冷鮮奶' : '急冷奶粉';
      } else if (res.shareMode === 'share_two') {
        modeHint.textContent = '無冰搖完分 2 杯';
      } else {
        modeHint.textContent = '全融約 ' + res.fill.meltedMl + ' ml';
      }
      const cta = document.createElement('span');
      cta.className = 'drink-card-cta';
      cta.textContent = '展開詳情 ›';
      foot.appendChild(modeHint);
      foot.appendChild(cta);

      card.appendChild(top);
      card.appendChild(grid);
      card.appendChild(foot);
      card.addEventListener('click', function () {
        openSheet(drinkId);
      });

      el.drinkCardGrid.appendChild(card);
    });
  }

  function renderUrgentPage() {
    const shareText = (calc.supportsShareMode(state.targetMl, 'yuanyang') && state.shareMode === 'share_two')
      ? '2 人分著喝'
      : '1 人獨享';
    el.urgentTargetTag.textContent = state.targetMl + ' ml・' + shareText;

    el.urgentDrinkGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-urgent-drink') === state.urgentDrinkId));
    });
    el.urgentMethodGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-urgent-mode') === state.urgentMode));
    });

    const res = getRecipeForDrink(state.urgentDrinkId, { brewMode: state.urgentMode });
    el.urgentResultCard.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'bar-head';
    const h = document.createElement('h2');
    h.textContent = res.title;
    head.appendChild(h);
    el.urgentResultCard.appendChild(head);
    el.urgentResultCard.appendChild(buildResultFragment(res));
  }

  function renderSheet() {
    if (!activeSheetDrinkId) {
      el.sheetBackdrop.hidden = true;
      document.body.classList.remove('sheet-open');
      return;
    }

    const drinkId = activeSheetDrinkId;
    const pref = state.prefs[drinkId];
    const res = getRecipeForDrink(drinkId);

    el.sheetBackdrop.hidden = false;
    document.body.classList.add('sheet-open');

    el.sheetTitle.textContent = res.title;
    el.sheetSubtitle.textContent = res.subtitle;

    el.sheetBrewRow.hidden = !res.controls.showBrewMode;
    if (res.controls.showBrewMode) {
      el.sheetBrewGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-brew') === res.brewMode));
      });
    }

    if (res.controls.coffeeOptions.length > 0) {
      el.sheetCoffeeRow.hidden = false;
      el.sheetCoffeeGroup.innerHTML = '';
      res.controls.coffeeOptions.forEach(function (opt) {
        const btn = createBtn(opt.label, {
          class: 'seg-btn',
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

    const anyTune = !el.sheetBrewRow.hidden || !el.sheetCoffeeRow.hidden || !el.sheetTeaBagRow.hidden || !el.sheetRichRow.hidden || !el.sheetKidsServingsRow.hidden || !el.sheetKidsIceRow.hidden;
    el.sheetTuneBox.hidden = !anyTune;

    el.sheetResultContent.innerHTML = '';
    el.sheetResultContent.appendChild(buildResultFragment(res));
  }

  function openSheet(drinkId) {
    activeSheetDrinkId = drinkId;
    renderSheet();
    el.sheetCloseBtn.focus();
  }

  function closeSheet() {
    activeSheetDrinkId = null;
    renderSheet();
  }

  function renderAll() {
    renderNavAndPages();
    renderDrinksPage();
    renderUrgentPage();
    renderSheet();
  }

  // ==================== 事件綁定 ====================
  el.navButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const target = btn.getAttribute('data-nav');
      if (!target || !el.pages[target]) return;
      state.page = target;
      closeSheet();
      saveState();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  });

  function normalizeShareModeForTarget(nextTarget) {
    if (!calc.supportsShareMode(nextTarget, 'yuanyang') && state.shareMode === 'share_two') {
      state.shareMode = 'solo';
      // 離開 2 人分著喝模式時，重置被雙人模式拉高的 4 g 咖啡粉，避免單人誤喝雙倍咖啡因
      if (state.prefs.latte.coffeeG === 4) state.prefs.latte.coffeeG = 2;
      if (state.prefs.yuanyang.coffeeG === 4) state.prefs.yuanyang.coffeeG = 2;
    }
  }

  el.targetPresetGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    state.targetMl = Number(btn.getAttribute('data-target'));
    normalizeShareModeForTarget(state.targetMl);
    saveState();
    renderAll();
  });

  el.customTargetInput.addEventListener('input', function () {
    const raw = Number(el.customTargetInput.value);
    if (!Number.isFinite(raw) || raw < 100) return;
    state.targetMl = calc.clampTargetMl(raw);
    normalizeShareModeForTarget(state.targetMl);
    saveState();
    renderAll();
  });

  el.customTargetInput.addEventListener('blur', function () {
    const clamped = calc.clampTargetMl(el.customTargetInput.value);
    state.targetMl = clamped;
    el.customTargetInput.value = String(clamped);
    normalizeShareModeForTarget(state.targetMl);
    saveState();
    renderAll();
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

  el.sheetBrewGroup.addEventListener('click', function (e) {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !activeSheetDrinkId) return;
    state.prefs[activeSheetDrinkId].brewMode = btn.getAttribute('data-brew');
    saveState();
    renderAll();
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
  el.sheetBackdrop.addEventListener('click', function (e) {
    if (e.target === el.sheetBackdrop) closeSheet();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && activeSheetDrinkId) closeSheet();
  });

  const isStandalone = document.documentElement.dataset.standalone === 'true' || window.location.protocol === 'file:';

  function updateOnlineBadge() {
    if (!el.offlineBadge) return;
    if (isStandalone) {
      el.offlineBadge.textContent = '單檔離線版';
      return;
    }
    el.offlineBadge.textContent = navigator.onLine ? 'PWA 離線就緒' : '離線運作中';
  }

  window.addEventListener('online', updateOnlineBadge);
  window.addEventListener('offline', updateOnlineBadge);
  updateOnlineBadge();

  if (
    !isStandalone &&
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  renderAll();
})();
