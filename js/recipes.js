/**
 * 每日無加糖冰飲配比與 900 ml 保冷搖搖杯防溢校核引擎（Config-First、零外部依賴）
 *
 * 核心操作思維：以「今天預計泡多少容量（targetMl）」為主軸，
 * 搭配固定主力器具「900 ml 不鏽鋼保冷搖搖杯」自動校核搖勻防溢水位。
 *
 * 固定原料基準：
 * - 咖啡：雀巢金牌微研磨咖啡 120 g
 * - 奶粉：紅牛特級即溶全脂奶粉 2.1 kg
 * - 紅茶：天仁茗茶防潮包阿薩姆紅茶 2 g × 100 入
 * - 鮮奶：應急鮮奶版備案（與自製優格共用）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DrinkCalc = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** 集中參數設定 */
  const CONFIG = {
    shakerCapacityMl: 900, // 固定主力器材：900 ml 不鏽鋼保冷搖搖杯
    targetPresets: [400, 500, 600, 750, 800],
    targetRange: { min: 300, max: 900 },
    volumeFactors: {
      powderMlPerG: 0.75,    // 全脂奶粉溶於水後之體積增幅（約 0.75 ml/g）
      coffeeMlPerG: 0.5,     // 即溶咖啡粉溶於水後之體積增幅（極微）
      iceSolidMlPerG: 1.09,  // 冰塊固體體積（密度約 0.917 g/cm³）
      iceMeltedMlPerG: 1.0,  // 冰塊完全融化為水之體積
      teaBagRetentionMl: 10  // 每包 2 g 碎茶熱泡拎出不擠壓約吸走 10 ml 水
    },
    fillThresholds: {
      safeMaxPct: 85,   // <= 85%：900 ml 搖搖杯空間充裕，適合放彈簧球搖勻
      cautionMaxPct: 92 // 86% ~ 92%：接近滿杯，冰塊最後輕放；> 92%：易溢警示
    }
  };

  /** 品項定義 */
  const DRINKS = {
    latte: {
      id: 'latte',
      name: '冰奶咖',
      shortName: '奶咖',
      hasTea: false,
      hasCoffee: true,
      supportsHotUrgent: false
    },
    milk_tea: {
      id: 'milk_tea',
      name: '冰奶茶',
      shortName: '奶茶',
      hasTea: true,
      hasCoffee: false,
      supportsHotUrgent: true
    },
    yuanyang: {
      id: 'yuanyang',
      name: '冰鴛鴦',
      shortName: '鴛鴦',
      hasTea: true,
      hasCoffee: true,
      supportsHotUrgent: true
    },
    kids_milk: {
      id: 'kids_milk',
      name: '小朋友純牛奶',
      shortName: '純牛奶',
      hasTea: false,
      hasCoffee: false,
      supportsHotUrgent: false
    }
  };

  /**
   * 單人冷水基準節點（嚴格單調遞增，50 ml 水量整數階梯）：
   * 300 -> 190/25/80
   * 400 -> 250/30/100（定案標準杯，12.0%）
   * 500 -> 300/35/140（11.7%）
   * 600 -> 350/35/180（10.0%）
   * 750 -> 400/40/200（10.0%）
   * 800 -> 450/40/220（定案單人清爽大杯，8.9%，可切濃奶 400 ml = 10.0%）
   * 900 -> 500/40/270（近滿提醒）
   */
  const SOLO_ANCHORS = [
    { target: 300, liquid: 190, powder: 25, ice: 80 },
    { target: 400, liquid: 250, powder: 30, ice: 100 },
    { target: 500, liquid: 300, powder: 35, ice: 140 },
    { target: 600, liquid: 350, powder: 35, ice: 180 },
    { target: 750, liquid: 400, powder: 40, ice: 200 },
    { target: 800, liquid: 450, powder: 40, ice: 220 },
    { target: 900, liquid: 500, powder: 40, ice: 270 }
  ];

  function clampTargetMl(raw) {
    if (raw == null || (typeof raw === 'string' && raw.trim() === '')) return 800;
    const num = Number(raw);
    if (!Number.isFinite(num)) return 800;
    return Math.min(CONFIG.targetRange.max, Math.max(CONFIG.targetRange.min, Math.round(num)));
  }

  function roundToStep(value, step) {
    return Math.round(value / step) * step;
  }

  /**
   * 目標泡量 >= 700 ml 時，可切換「1 人獨享（減粉控因）」或「2 人分著喝（標準 ×2）」
   */
  function supportsShareMode(targetMl, drinkId) {
    if (drinkId === 'kids_milk') return false;
    return clampTargetMl(targetMl) >= 700;
  }

  function getAvailableShareModes(targetMl, drinkId) {
    if (!supportsShareMode(targetMl, drinkId)) return [];
    return [
      { id: 'solo', label: '1 人獨享', desc: '減粉控因・上限 40g' },
      { id: 'share_two', label: '2 人分著喝', desc: '標準×2・搖完分 2 杯' }
    ];
  }

  /**
   * 計算飲品體積與 900 ml 主力搖搖杯之防溢狀態
   */
  function evaluateFill(liquidMl, powderG, coffeeG, iceInCupG, options) {
    const opts = options || {};
    const shakerMl = opts.shakerCapacityMl || CONFIG.shakerCapacityMl;
    const f = CONFIG.volumeFactors;
    const dissolvedVolume = liquidMl + powderG * f.powderMlPerG + coffeeG * f.coffeeMlPerG;
    const withIceMl = Math.round(dissolvedVolume + iceInCupG * f.iceSolidMlPerG);
    const meltedMl = Math.round(dissolvedVolume + iceInCupG * f.iceMeltedMlPerG);

    if (opts.splitBeforeIce) {
      const perCupIceG = opts.perCupIceG ?? 100;
      const shakePct = Math.round((dissolvedVolume / shakerMl) * 100);
      return {
        shakerMl,
        dissolvedMl: Math.round(dissolvedVolume),
        withIceMl: Math.round(dissolvedVolume), // 主杯搖勻階段不加冰
        meltedMl: Math.round(dissolvedVolume + perCupIceG * 2 * f.iceMeltedMlPerG),
        fillPct: shakePct,
        level: shakePct > CONFIG.fillThresholds.safeMaxPct ? 'caution' : 'safe',
        finishPerCupMl: Math.round(dissolvedVolume / 2 + perCupIceG * f.iceSolidMlPerG),
        label: '分裝前主杯水位（未加冰）',
        advice: '主杯內容物先混合均勻，再平均分裝 2 杯' + (perCupIceG > 0 ? '，各補 ' + perCupIceG + ' g 冰塊。' : '。')
      };
    }

    const fillPct = Math.round((withIceMl / shakerMl) * 100);
    let level = 'safe';
    let label = '900 ml 搖搖杯空間充裕';
    let advice = '含冰約 ' + withIceMl + ' ml（全融約 ' + meltedMl + ' ml），預留約 ' + Math.max(0, shakerMl - withIceMl) + ' ml 奶泡與搖晃空間。';

    if (fillPct > CONFIG.fillThresholds.cautionMaxPct) {
      level = 'danger';
      label = '接近 900 ml 杯口，容易溢蓋！';
      advice = '含冰已達 ' + withIceMl + ' ml（佔 ' + fillPct + '%），建議減少冰塊或改選 800 ml 以下避免溢蓋。';
    } else if (fillPct > CONFIG.fillThresholds.safeMaxPct) {
      level = 'caution';
      label = '900 ml 杯較滿，冰塊最後輕放';
      advice = '含冰約 ' + withIceMl + ' ml（佔 ' + fillPct + '%），先搖勻，再視剩餘空間分次加冰。';
    }

    return {
      shakerMl,
      dissolvedMl: Math.round(dissolvedVolume),
      withIceMl,
      meltedMl,
      fillPct,
      level,
      label,
      advice
    };
  }

  /**
   * 依據節點線性插值，保證 300~900 ml 全區間嚴格單調遞增、無分段斷崖
   */
  function interpolateSoloBase(targetMl) {
    const anchors = SOLO_ANCHORS;
    if (targetMl <= anchors[0].target) return Object.assign({}, anchors[0]);
    const last = anchors[anchors.length - 1];
    if (targetMl >= last.target) return Object.assign({}, last);

    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (targetMl >= a.target && targetMl <= b.target) {
        if (targetMl === a.target) return Object.assign({}, a);
        if (targetMl === b.target) return Object.assign({}, b);
        const t = (targetMl - a.target) / (b.target - a.target);
        return {
          target: targetMl,
          liquid: roundToStep(a.liquid + t * (b.liquid - a.liquid), 10),
          powder: roundToStep(a.powder + t * (b.powder - a.powder), 5),
          ice: roundToStep(a.ice + t * (b.ice - a.ice), 10)
        };
      }
    }
    return Object.assign({}, anchors[1]);
  }

  function resolveSoloColdProfile(targetMl, richerMilk) {
    const base = interpolateSoloBase(targetMl);
    const showRicherMilk = targetMl >= 780;
    const liquidMl = (showRicherMilk && richerMilk) ? Math.max(380, base.liquid - 50) : base.liquid;
    const iceLabel = targetMl === 800 ? '200～250 g' : (base.ice + ' g');

    let tierLabel = targetMl + ' ml 自訂杯';
    let subtitle = '依目標 ' + targetMl + ' ml 平滑計算，單人清爽減負比例';

    if (targetMl === 400) {
      tierLabel = '400 ml 標準杯';
      subtitle = '日常單杯配方';
    } else if (targetMl === 500) {
      tierLabel = '500 ml 中杯';
      subtitle = '1 人中杯（300 ml 水＋35 g 奶粉，濃郁順口）';
    } else if (targetMl === 600) {
      tierLabel = '600 ml 中大杯';
      subtitle = '1 人中大杯（350 ml 水＋35 g 奶粉，清爽解渴）';
    } else if (targetMl === 750) {
      tierLabel = '750 ml 單人大杯';
      subtitle = '1 人獨享大杯・濃奶比例（400 ml 水＋40 g 奶粉）';
    } else if (targetMl === 800) {
      tierLabel = '800 ml 單人' + (richerMilk ? '濃奶' : '清爽') + '大杯';
      subtitle = richerMilk
        ? '1 人獨享大杯・濃奶微調（400 ml 水＋40 g 奶粉）'
        : '清爽配比，使用 40 g 奶粉';
    } else if (targetMl < 400) {
      tierLabel = targetMl + ' ml 小杯';
      subtitle = '依容量調整水、奶粉與冰塊用量';
    } else if (targetMl >= 700) {
      tierLabel = targetMl + ' ml 單人大杯';
      subtitle = '1 人獨享大杯（奶粉鎖 40 g、咖啡控量，900 ml 搖搖杯即時校核）';
    }

    return {
      liquidMl,
      powderG: base.powder,
      iceG: base.ice,
      iceLabel,
      showRicherMilk,
      tierLabel,
      subtitle
    };
  }

  /**
   * 計算完整配方、步驟與 900 ml 搖搖杯防溢校核結果
   *
   * @param {Object} input
   * @param {number} input.targetMl - 今天預計泡的目標容量（300~900 ml）
   * @param {string} input.drinkId - 'latte' | 'milk_tea' | 'yuanyang' | 'kids_milk'
   * @param {string} [input.shareMode] - 'solo' | 'share_two'（僅 targetMl >= 700 時生效）
   * @param {string} [input.brewMode] - 'cold' | 'hot_powder' | 'hot_fresh_milk'
   * @param {number} [input.coffeeG] - 咖啡粉克數微調
   * @param {number} [input.teaBags] - 茶包數微調
   * @param {boolean} [input.richerMilk] - >= 780 ml 單人大杯是否減水 50 ml（奶味更濃）
   * @param {number} [input.kidsServings] - 小朋友純牛奶獨立份數（1 或 2，預設 1，不受大人目標容量連動）
   * @param {boolean} [input.kidsIce] - 小朋友純牛奶是否加少冰
   */
  function calculateRecipe(input) {
    const targetMl = clampTargetMl(input && input.targetMl);
    const drink = DRINKS[input && input.drinkId] || DRINKS.yuanyang;

    const availableShareModes = getAvailableShareModes(targetMl, drink.id);
    const isShareTwo = availableShareModes.length > 0 && input && input.shareMode === 'share_two';
    const shareMode = isShareTwo ? 'share_two' : 'solo';

    const rawBrewMode = (input && input.brewMode) || 'cold';
    const brewMode = (drink.supportsHotUrgent && (rawBrewMode === 'hot_powder' || rawBrewMode === 'hot_fresh_milk'))
      ? rawBrewMode
      : 'cold';

    const richerMilk = Boolean(input && input.richerMilk);
    const kidsIce = Boolean(input && input.kidsIce);

    // ==================== 1. 小朋友純牛奶（獨立份數，不受大人 800 ml 連動） ====================
    if (drink.id === 'kids_milk') {
      const kidsServings = (input && Number(input.kidsServings) === 2) ? 2 : 1;
      const isDouble = kidsServings === 2;
      const waterMl = isDouble ? 400 : 200;
      const powderG = isDouble ? 60 : 30;
      const iceG = kidsIce ? (isDouble ? 80 : 50) : 0;

      const fill = isDouble
        ? evaluateFill(waterMl, powderG, 0, 0, { splitBeforeIce: true, perCupIceG: iceG / 2 })
        : evaluateFill(waterMl, powderG, 0, iceG);
      const items = [
        { key: 'liquid', label: '冰開水（4°C）', value: waterMl + ' ml', note: isDouble ? '2 份總水量（分 2 杯喝）' : '固定 1 份基準，不受大人杯量影響' },
        { key: 'powder', label: '紅牛全脂奶粉', value: powderG + ' g', note: isDouble ? '約 2 份乳品（每杯 30 g）' : '約 1 份乳品（國健署標準）' },
        { key: 'ice', label: '冰塊（最後放）', value: iceG > 0 ? iceG + ' g' : '不加冰', note: iceG > 0 ? (isDouble ? '分杯後各補 ' + iceG / 2 + ' g' : '搖勻後再放入') : '依小朋友習慣可切換少冰' }
      ];
      const steps = [
        '確認杯內乾淨無塗層放彈簧球，先倒入 ' + waterMl + ' ml 冰開水。',
        '倒入 ' + powderG + ' g 紅牛奶粉，蓋緊搖晃 ' + (isDouble ? '15' : '10') + ' 秒至完全溶解。',
        iceG > 0
          ? (isDouble ? '平均分裝為 2 杯，再各補 40 g 冰塊輕晃降溫。' : '最後放入 ' + iceG + ' g 冰塊輕晃降溫。')
          : (isDouble ? '平均分裝為 2 杯，每杯約 ' + fill.finishPerCupMl + ' ml。' : '即可直接飲用，無須另加糖。')
      ];

      return {
        targetMl,
        drink,
        shareMode: 'solo',
        availableShareModes: [],
        brewMode: 'cold',
        title: drink.name + '｜' + (isDouble ? '2 份（分 2 杯）' : '標準 1 份'),
        subtitle: '無加糖（含奶粉天然乳糖）・份數獨立不隨大人變動',
        items,
        steps,
        fill,
        controls: {
          showBrewMode: false,
          showRicherMilk: false,
          richerMilk: false,
          coffeeOptions: [],
          selectedCoffeeG: 0,
          teaBagOptions: [],
          selectedTeaBags: 0,
          showKidsServings: true,
          kidsServings,
          showKidsIce: true,
          kidsIce
        },
        badges: [
          isDouble ? '每杯約 ' + fill.finishPerCupMl + ' ml' : '成品約 ' + fill.withIceMl + ' ml',
          isDouble ? '2 份乳品（分 2 杯）' : '國健署 1 份乳品'
        ]
      };
    }

    // ==================== 2. 決定咖啡粉與茶包選項 ====================
    const isLarge = targetMl >= 700 && !isShareTwo;
    let coffeeOptions = [];
    let coffeeG = 0;
    let teaBagOptions = [];
    let teaBags = 0;

    if (isShareTwo) {
      if (drink.hasCoffee) {
        coffeeOptions = [
          { value: 2, label: '2 g（低咖啡因）' },
          { value: 4, label: '4 g（標準 ×2）' }
        ];
        coffeeG = (input && Number(input.coffeeG) === 2) ? 2 : 4;
      }
      if (drink.id === 'milk_tea') {
        teaBagOptions = [
          { value: 2, label: '2 包（清爽）' },
          { value: 3, label: '3 包（標準）' },
          { value: 4, label: '4 包（濃茶）' }
        ];
        teaBags = (input && [2, 3, 4].indexOf(Number(input.teaBags)) >= 0) ? Number(input.teaBags) : 3;
      } else if (drink.id === 'yuanyang') {
        teaBags = 2;
      }
    } else if (isLarge) {
      // 1 人獨享大杯（700~900 ml）：冰奶咖依定案 A3 預設 2 g，附 2 g / 3 g 切換
      if (drink.id === 'latte') {
        coffeeOptions = [
          { value: 2, label: '2 g（標準控因）' },
          { value: 3, label: '3 g（濃郁版）' }
        ];
        coffeeG = (input && Number(input.coffeeG) === 3) ? 3 : 2;
      } else if (drink.id === 'yuanyang') {
        coffeeOptions = [
          { value: 1, label: '1 g（低咖啡因）' },
          { value: 2, label: '2 g（定案標準）' }
        ];
        coffeeG = (input && Number(input.coffeeG) === 1) ? 1 : 2;
      }
      if (drink.hasTea) teaBags = 2;
    } else {
      // 300~699 ml（小杯／標準杯／中杯）
      if (drink.id === 'latte') {
        coffeeOptions = [
          { value: 2, label: '2 g（定案標準）' },
          { value: 3, label: '3 g（過渡中濃）' },
          { value: 4, label: '4 g（濃郁）' }
        ];
        coffeeG = (input && [2, 3, 4].indexOf(Number(input.coffeeG)) >= 0) ? Number(input.coffeeG) : 2;
      } else if (drink.id === 'yuanyang') {
        coffeeOptions = [
          { value: 1, label: '1 g（低咖啡因）' },
          { value: 2, label: '2 g（定案標準）' }
        ];
        coffeeG = (input && Number(input.coffeeG) === 1) ? 1 : 2;
      }
      if (drink.id === 'milk_tea') {
        teaBagOptions = [
          { value: 1, label: '1 包（清爽）' },
          { value: 2, label: '2 包（濃茶）' }
        ];
        teaBags = (input && Number(input.teaBags) === 1) ? 1 : 2;
      } else if (drink.id === 'yuanyang') {
        teaBags = targetMl >= 550 ? 2 : 1;
      }
    }

    // ==================== 3. 忘記冷泡：熱萃急冷法 ====================
    if (brewMode === 'hot_powder' || brewMode === 'hot_fresh_milk') {
      const hotTeaBags = drink.id === 'milk_tea'
        ? (isShareTwo ? 4 : (targetMl < 400 ? 1 : 2))
        : (isLarge || isShareTwo || targetMl >= 550 ? 2 : 1);

      const retainedMl = hotTeaBags * CONFIG.volumeFactors.teaBagRetentionMl;
      const vesselText = isShareTwo ? '大馬克杯或耐熱量杯' : '一般馬克杯';

      if (brewMode === 'hot_fresh_milk') {
        let hotWaterMl = 100;
        let chillIceG = 100;
        let freshMilkMl = 150;
        let lockIceG = 80;

        if (isShareTwo) {
          hotWaterMl = 200;
          chillIceG = 200;
          freshMilkMl = 300;
          lockIceG = 160;
        } else if (isLarge) {
          hotWaterMl = 150;
          chillIceG = 150;
          freshMilkMl = 200;
          lockIceG = targetMl >= 800 ? 180 : 150;
        } else if (targetMl >= 500) {
          hotWaterMl = 120;
          chillIceG = 120;
          freshMilkMl = 180;
          lockIceG = targetMl >= 600 ? 130 : 100;
        } else if (targetMl < 400) {
          hotWaterMl = 80;
          chillIceG = 80;
          freshMilkMl = 120;
          lockIceG = 60;
        }

        // 物理熱平衡：1:1 熱水與急冷冰塊，扣除茶包拎出吸水後約 0~4°C 冰茶底
        const teaBaseMl = Math.max(60, hotWaterMl - retainedMl + chillIceG);
        const totalLiquidMl = teaBaseMl + freshMilkMl;
        const fill = isShareTwo
          ? evaluateFill(totalLiquidMl, 0, coffeeG, 0, { splitBeforeIce: true, perCupIceG: 80 })
          : evaluateFill(totalLiquidMl, 0, coffeeG, lockIceG);

        const items = [
          { key: 'hot_tea', label: '1. ' + vesselText + '熱萃', value: hotWaterMl + ' ml 熱水 ＋ ' + hotTeaBags + ' 包茶', note: '計時 1.5～2 分鐘撈出，勿擠壓' },
          ...(drink.hasCoffee ? [{ key: 'coffee', label: '1b. 趁熱溶咖啡粉', value: coffeeG + ' g', note: '撈出茶包後趁熱直接拌勻' }] : []),
          { key: 'chill_ice', label: '2. 保冷杯急冷冰塊', value: chillIceG + ' g', note: '先放保冷杯（免鋼球），倒入熱茶後開蓋攪拌，急冷後約 ' + teaBaseMl + ' ml 冰茶' },
          { key: 'fresh_milk', label: '3. 倒入冰鮮奶', value: freshMilkMl + ' ml', note: '不需放不鏽鋼彈簧球' },
          { key: 'lock_ice', label: '4. 補冰鎖溫', value: isShareTwo ? '分杯各補 80 g' : lockIceG + ' g', note: isShareTwo ? '分裝 2 杯後再各自補冰輕搖' : '輕搖幾下即可飲用' }
        ];

        const steps = [
          vesselText + '倒入 ' + hotWaterMl + ' ml 熱水泡 ' + hotTeaBags + ' 包紅茶，嚴格計時 1.5～2 分鐘拎出丟掉（勿擠壓）。' + (drink.hasCoffee ? '趁熱拌勻 ' + coffeeG + ' g 咖啡粉。' : ''),
          '保冷杯先放 ' + chillIceG + ' g 冰塊（免放鋼球），倒入熱茶後開蓋攪拌，待茶湯降溫。',
          '倒入 ' + freshMilkMl + ' ml 冰鮮奶。',
          isShareTwo
            ? '先平均分裝到 2 個杯子，再各自補 80 g 冰塊輕搖鎖溫。'
            : '最後補 ' + lockIceG + ' g 冰塊輕搖鎖溫即可帶出門。'
        ];

        return {
          targetMl,
          drink,
          shareMode,
          availableShareModes,
          brewMode,
          title: drink.name + '｜熱萃急冷（鮮奶版）',
          subtitle: '忘記冷泡時的備用配方・' + (isShareTwo ? '2 人分著喝' : '目標 ' + targetMl + ' ml') + '・免鋼球',
          items,
          steps,
          fill,
          controls: {
            showBrewMode: true,
            showRicherMilk: false,
            richerMilk: false,
            coffeeOptions,
            selectedCoffeeG: coffeeG,
            teaBagOptions: [],
            selectedTeaBags: hotTeaBags,
            showKidsServings: false,
            kidsServings: 1,
            showKidsIce: false,
            kidsIce: false
          },
          badges: [
            isShareTwo ? '無冰混合約 ' + fill.dissolvedMl + ' ml' : '含冰約 ' + fill.withIceMl + ' ml（全融 ' + fill.meltedMl + ' ml）',
            '免鋼球'
          ]
        };
      }

      // A. 奶粉版急冷（1:1 急冷冰熱平衡，終溫約 3~4°C，精準還原目標冰茶底）
      let hotWaterMl = 100;
      let coldWaterMl = 50;
      let chillIceG = 100;
      let powderG = 30;
      let lockIceG = 90;
      let lockIceLabel = '80～100 g';
      let showHotRichToggle = false;

      if (isShareTwo) {
        hotWaterMl = 200;
        chillIceG = 200;
        coldWaterMl = 120; // 200 + 200 + 120 - (20~40吸水) ≈ 480~500 ml 冰茶底
        powderG = 60;
        lockIceG = 200;
        lockIceLabel = '分杯各補 100 g';
      } else if (isLarge) {
        const solo = resolveSoloColdProfile(targetMl, richerMilk);
        showHotRichToggle = solo.showRicherMilk;
        hotWaterMl = 150;
        chillIceG = 150; // 150 ml 熱水配 150 g 急冷冰，熱平衡壓至 ~3~4°C
        // 補回茶包吸水量（20 ml），讓急冷還原後的冰茶底精準對齊目標水量（400/450/500 ml）
        coldWaterMl = Math.max(80, roundToStep(solo.liquidMl - (hotWaterMl + chillIceG - retainedMl), 10));
        powderG = solo.powderG;
        lockIceG = targetMl === 800 ? 210 : Math.max(150, solo.iceG - 10);
        lockIceLabel = targetMl === 800 ? '200～220 g' : (lockIceG + ' g');
      } else if (targetMl === 400) {
        // 嚴格保留定案 400 ml 急冷數字（100 熱 + 50 冰水 + 100 急冷冰 → 約 230~240 ml 冰茶底）
        hotWaterMl = 100;
        coldWaterMl = 50;
        chillIceG = 100;
        powderG = 30;
        lockIceG = 90;
        lockIceLabel = '80～100 g';
      } else if (targetMl < 400) {
        const solo = resolveSoloColdProfile(targetMl, false);
        hotWaterMl = 80;
        chillIceG = 80;
        coldWaterMl = Math.max(20, roundToStep(solo.liquidMl - (hotWaterMl + chillIceG - retainedMl), 10));
        powderG = solo.powderG;
        lockIceG = Math.max(60, solo.iceG - 10);
        lockIceLabel = lockIceG + ' g';
      } else {
        // 410~699 ml（含 500 / 600 ml）
        const solo = resolveSoloColdProfile(targetMl, false);
        hotWaterMl = 120;
        chillIceG = 120;
        coldWaterMl = Math.max(40, roundToStep(solo.liquidMl - (hotWaterMl + chillIceG - retainedMl), 10));
        powderG = solo.powderG;
        lockIceG = Math.max(90, solo.iceG - 10);
        lockIceLabel = lockIceG + ' g';
      }

      const chilledTeaBaseMl = Math.max(100, hotWaterMl - retainedMl + coldWaterMl + chillIceG);
      const fill = isShareTwo
        ? evaluateFill(chilledTeaBaseMl, powderG, coffeeG, 0, { splitBeforeIce: true, perCupIceG: 100 })
        : evaluateFill(chilledTeaBaseMl, powderG, coffeeG, lockIceG);

      const items = [
        { key: 'hot_tea', label: '1. ' + vesselText + '熱萃', value: hotWaterMl + ' ml 熱水 ＋ ' + hotTeaBags + ' 包茶', note: '計時 1.5～2 分鐘撈出，勿擠壓' },
        {
          key: 'chill',
          label: '2. 保冷杯急冷',
          value: (coldWaterMl > 0 ? coldWaterMl + ' ml 冰水 ＋ ' : '') + chillIceG + ' g 冰塊',
          note: '先不放鋼球，倒入熱茶後開蓋攪拌，急冷後約 ' + chilledTeaBaseMl + ' ml 冰茶'
        },
        ...(drink.hasCoffee ? [{ key: 'coffee', label: '3. 雀巢咖啡粉', value: coffeeG + ' g', note: '放鋼球後與奶粉一起倒入' }] : []),
        { key: 'powder', label: (drink.hasCoffee ? '4. ' : '3. ') + '紅牛全脂奶粉', value: powderG + ' g', note: isShareTwo ? '確認茶湯冰涼再下粉，搖 15 秒防結塊' : '確認茶湯已冰涼再加粉搖 10 秒' },
        { key: 'lock_ice', label: (drink.hasCoffee ? '5. ' : '4. ') + '補冰鎖溫', value: lockIceLabel, note: isShareTwo ? '分裝 2 杯後再各自補冰' : '最後放入，水位以 ' + lockIceG + ' g 冰塊估算' }
      ];

      const steps = [
        vesselText + '倒 ' + hotWaterMl + ' ml 熱水泡 ' + hotTeaBags + ' 包紅茶，計時 1.5～2 分鐘撈出丟棄（勿在保冷杯悶泡、勿擠壓）。',
        '保冷杯先放 ' + (coldWaterMl > 0 ? coldWaterMl + ' ml 冰開水＋' : '') + chillIceG + ' g 冰塊（先不放鋼球），倒入熱茶後開蓋攪拌，急冷後約 ' + chilledTeaBaseMl + ' ml 冰茶底。',
        '確認茶湯冷卻後，放進彈簧球，倒入 ' + powderG + ' g 奶粉' + (drink.hasCoffee ? '＋' + coffeeG + ' g 咖啡粉' : '') + '，蓋緊用力搖 ' + (isShareTwo ? '15 秒確認杯底無結塊。' : '10 秒。'),
        isShareTwo
          ? '先平均分裝進 2 個杯子，再各自補 100 g 冰塊鎖溫。'
          : '最後補 ' + lockIceLabel + ' 冰塊鎖溫，即可蓋緊帶出門。'
      ];

      return {
        targetMl,
        drink,
        shareMode,
        availableShareModes,
        brewMode,
        title: drink.name + '｜熱萃急冷（奶粉版）',
        subtitle: '忘記冷泡時的備用配方・' + (isShareTwo ? '2 人分著喝' : '目標 ' + targetMl + ' ml'),
        items,
        steps,
        fill,
        controls: {
          showBrewMode: true,
          showRicherMilk: showHotRichToggle,
          richerMilk,
          coffeeOptions,
          selectedCoffeeG: coffeeG,
          teaBagOptions: [],
          selectedTeaBags: hotTeaBags,
          showKidsServings: false,
          kidsServings: 1,
          showKidsIce: false,
          kidsIce: false
        },
        badges: [
          isShareTwo ? '無冰搖勻約 ' + fill.dissolvedMl + ' ml' : '含冰約 ' + fill.withIceMl + ' ml（全融 ' + fill.meltedMl + ' ml）',
          '急冷茶底約 ' + chilledTeaBaseMl + ' ml'
        ]
      };
    }

    // ==================== 4. 日常冷水版 ====================
    let liquidMl = 250;
    let powderG = 30;
    let iceG = 100;
    let iceLabel = '100 g';
    let titleSuffix = '';
    let subtitle = '';
    let showRicherMilk = false;

    if (isShareTwo) {
      liquidMl = 500;
      powderG = 60;
      iceG = 200;
      iceLabel = '分杯各補 100 g';
      titleSuffix = '2 人分著喝（標準 ×2）';
      subtitle = '900 ml 主杯先不加冰搖勻濃底 → 分裝 2 杯後再各補 100 g 冰塊';
    } else {
      const profile = resolveSoloColdProfile(targetMl, richerMilk);
      liquidMl = profile.liquidMl;
      powderG = profile.powderG;
      iceG = profile.iceG;
      iceLabel = profile.iceLabel;
      titleSuffix = profile.tierLabel;
      subtitle = profile.subtitle;
      showRicherMilk = profile.showRicherMilk;
    }

    const fill = isShareTwo
      ? evaluateFill(liquidMl, powderG, coffeeG, 0, { splitBeforeIce: true, perCupIceG: 100 })
      : evaluateFill(liquidMl, powderG, coffeeG, iceG);

    const liquidLabel = drink.hasTea ? '冷泡阿薩姆紅茶（4°C）' : '冰開水（4°C）';
    const liquidNote = drink.hasTea
      ? '前晚玻璃瓶冷藏 ' + teaBags + ' 包泡 6～8 小時，拎出勿擠壓'
      : '直接使用冰箱 4°C 冰開水';

    const items = [
      { key: 'liquid', label: liquidLabel, value: liquidMl + ' ml', note: liquidNote },
      ...(drink.hasCoffee ? [{
        key: 'coffee',
        label: '雀巢金牌咖啡粉',
        value: coffeeG + ' g',
        note: (drink.id === 'yuanyang' && isLarge)
          ? '此配方同時含紅茶與咖啡'
          : '冷水可直溶，與奶粉一起倒入'
      }] : []),
      {
        key: 'powder',
        label: '紅牛全脂奶粉',
        value: powderG + ' g',
        note: isLarge ? '單人配方用量上限 40 g' : (isShareTwo ? '每人份 30 g × 2（先水後粉防結塊）' : '先水後粉防結塊')
      },
      {
        key: 'ice',
        label: '冰塊（最後放）',
        value: iceLabel,
        note: isShareTwo ? '分裝 2 杯後再各補 100 g' : '搖勻後放冰，水位以 ' + iceG + ' g 冰塊估算'
      }
    ];

    const steps = [];
    if (drink.hasTea) {
      steps.push('前晚用乾淨玻璃瓶裝 ' + liquidMl + ' ml 冰開水＋' + teaBags + ' 包茶包，冷藏 6～8 小時；隔天拎出茶包勿擠壓（別用保冷杯冷泡）。');
    }
    steps.push('確認 900 ml 保冷杯內膽無塗層放彈簧球 → 倒入 ' + liquidMl + ' ml ' + (drink.hasTea ? '冷泡紅茶' : '冰開水') + ' → 倒入 ' + powderG + ' g 奶粉' + (drink.hasCoffee ? '＋' + coffeeG + ' g 咖啡粉' : '') + '。');
    steps.push(isShareTwo
      ? '蓋緊杯蓋，用力搖晃 15 秒確認 60 g 奶粉完全溶解、杯底無結塊。'
      : '蓋緊杯蓋，用力搖晃 10 秒至完全溶解。');
    steps.push(isShareTwo
      ? '先平均分裝進 2 個杯子，再各自放入 100 g 冰塊鎖溫。'
      : '最後放入 ' + iceLabel + ' 冰塊鎖溫，即可帶出門。');

    return {
      targetMl,
      drink,
      shareMode,
      availableShareModes,
      brewMode: 'cold',
      title: drink.name + '｜' + titleSuffix,
      subtitle,
      items,
      steps,
      fill,
      controls: {
        showBrewMode: drink.supportsHotUrgent,
        showRicherMilk,
        richerMilk,
        coffeeOptions,
        selectedCoffeeG: coffeeG,
        teaBagOptions,
        selectedTeaBags: teaBags,
        showKidsServings: false,
        kidsServings: 1,
        showKidsIce: false,
        kidsIce: false
      },
      badges: isShareTwo
        ? ['無冰搖勻約 ' + fill.dissolvedMl + ' ml', '分杯各約 ' + fill.finishPerCupMl + ' ml']
        : ['含冰約 ' + fill.withIceMl + ' ml', '全融約 ' + fill.meltedMl + ' ml']
    };
  }

  return {
    CONFIG,
    DRINKS,
    SOLO_ANCHORS,
    clampTargetMl,
    supportsShareMode,
    getAvailableShareModes,
    evaluateFill,
    calculateRecipe
  };
}));
