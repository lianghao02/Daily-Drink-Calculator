import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const calc = require('../js/recipes.js');

function findValue(result, key) {
  const found = result.items.find((i) => i.key === key);
  return found ? found.value : null;
}

function parseLeadingNumber(str) {
  const m = String(str).match(/\d+/);
  return m ? Number(m[0]) : 0;
}

test('預計泡 800 ml（1 人獨享）：定案單人清爽大杯冰鴛鴦（450 ml 茶／40 g 奶粉／2 g 咖啡／200～250 g 冰，900 ml 杯 safe）', () => {
  const res = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang' });
  assert.equal(res.shareMode, 'solo');
  assert.equal(findValue(res, 'liquid'), '450 ml');
  assert.equal(findValue(res, 'coffee'), '2 g');
  assert.equal(findValue(res, 'powder'), '40 g');
  assert.equal(findValue(res, 'ice'), '200～250 g');
  assert.equal(res.fill.level, 'safe');
  assert.ok(res.fill.withIceMl >= 700 && res.fill.withIceMl <= 750);
  assert.ok(res.fill.meltedMl >= 680 && res.fill.meltedMl <= 740);
});

test('預計泡 800 ml「濃奶微調」將茶水由 450 ml 降至 400 ml 且維持 40 g 奶粉', () => {
  const res = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', richerMilk: true });
  assert.equal(findValue(res, 'liquid'), '400 ml');
  assert.equal(findValue(res, 'powder'), '40 g');
  assert.equal(res.fill.level, 'safe');
});

test('預計泡 800 ml 冰奶咖依定案 A3 預設 2 g 咖啡粉，並支援 2 g / 3 g 濃淡切換', () => {
  const defRes = calc.calculateRecipe({ targetMl: 800, drinkId: 'latte' });
  assert.equal(findValue(defRes, 'coffee'), '2 g');
  assert.deepEqual(defRes.controls.coffeeOptions.map((o) => o.value), [2, 3]);

  const strongRes = calc.calculateRecipe({ targetMl: 800, drinkId: 'latte', coffeeG: 3 });
  assert.equal(findValue(strongRes, 'coffee'), '3 g');
});

test('預計泡 400 / 500 / 600 / 750 / 800 ml 採整齊 50 ml 水量階梯（250→300→350→400→450），粉水比不反轉', () => {
  const expected = [
    [400, '250 ml', '30 g', '100 g', 0],
    [500, '300 ml', '35 g', '140 g', 0],
    [600, '350 ml', '35 g', '180 g', 0],
    [750, '400 ml', '40 g', '200 g', 2],
    [800, '450 ml', '40 g', '200～250 g', 2]
  ];
  for (const [targetMl, liq, pow, ice, shareCount] of expected) {
    const res = calc.calculateRecipe({ targetMl, drinkId: 'milk_tea' });
    assert.equal(res.availableShareModes.length, shareCount, `${targetMl} ml 雙人切換數不符`);
    assert.equal(findValue(res, 'liquid'), liq, `${targetMl} ml 水量不符`);
    assert.equal(findValue(res, 'powder'), pow, `${targetMl} ml 奶粉不符`);
    assert.equal(findValue(res, 'ice'), ice, `${targetMl} ml 冰塊不符`);
    assert.equal(res.fill.level, 'safe', `${targetMl} ml 應在 900 ml 搖搖杯安全線內`);
  }
});

test('全區間單調性檢驗：300～900 ml 每 10 ml 掃描，水量／奶粉／含冰成品量嚴格不反降，單人奶粉上限 <= 40 g', () => {
  let prevLiquid = 0;
  let prevPowder = 0;
  let prevTotal = 0;
  for (let t = 300; t <= 900; t += 10) {
    const res = calc.calculateRecipe({ targetMl: t, drinkId: 'yuanyang' });
    const liq = parseLeadingNumber(findValue(res, 'liquid'));
    const pow = parseLeadingNumber(findValue(res, 'powder'));
    assert.ok(liq >= prevLiquid, `target=${t}: 水量 ${liq} 小於前一階 ${prevLiquid}`);
    assert.ok(pow >= prevPowder, `target=${t}: 奶粉 ${pow} 小於前一階 ${prevPowder}`);
    assert.ok(pow <= 40, `target=${t}: 單人奶粉 ${pow}g 超過上限 40g`);
    assert.ok(res.fill.withIceMl >= prevTotal, `target=${t}: 成品量 ${res.fill.withIceMl} 小於前一階 ${prevTotal}`);
    prevLiquid = liq;
    prevPowder = pow;
    prevTotal = res.fill.withIceMl;
  }
});

test('小朋友純牛奶獨立於大人目標容量：大人選 800 ml 時仍預設固定 1 份（200 ml / 30 g），顯式選 2 份才加倍', () => {
  const defaultAt800 = calc.calculateRecipe({ targetMl: 800, drinkId: 'kids_milk' });
  assert.equal(defaultAt800.controls.kidsServings, 1);
  assert.equal(findValue(defaultAt800, 'liquid'), '200 ml');
  assert.equal(findValue(defaultAt800, 'powder'), '30 g');
  assert.equal(findValue(defaultAt800, 'ice'), '不加冰');

  const doubleKids = calc.calculateRecipe({ targetMl: 800, drinkId: 'kids_milk', kidsServings: 2, kidsIce: true });
  assert.equal(doubleKids.controls.kidsServings, 2);
  assert.equal(findValue(doubleKids, 'liquid'), '400 ml');
  assert.equal(findValue(doubleKids, 'powder'), '60 g');
  assert.equal(findValue(doubleKids, 'ice'), '80 g');
});

test('預計泡 800 ml 切換「2 人分著喝」：500 ml 茶／60 g 奶粉／4 g 咖啡，900 ml 主杯無冰搖勻 safe', () => {
  const res = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', shareMode: 'share_two' });
  assert.equal(res.shareMode, 'share_two');
  assert.equal(findValue(res, 'liquid'), '500 ml');
  assert.equal(findValue(res, 'powder'), '60 g');
  assert.equal(findValue(res, 'coffee'), '4 g');
  assert.equal(findValue(res, 'ice'), '分杯各補 100 g');
  assert.equal(res.fill.level, 'safe');
  assert.ok(res.fill.dissolvedMl >= 540 && res.fill.dissolvedMl <= 555);
  assert.ok(res.steps.some((s) => s.includes('15 秒')), '雙人 60 g 奶粉步驟應提醒搖 15 秒防杯底結塊');
});

test('忘記冷泡急冷法（400 ml 奶粉版）保留 Gemini 定案 100 ml 熱水＋50 ml 冰水＋100 g 急冷冰熱平衡', () => {
  const res = calc.calculateRecipe({ targetMl: 400, drinkId: 'yuanyang', brewMode: 'hot_powder' });
  assert.equal(findValue(res, 'hot_tea'), '100 ml 熱水 ＋ 1 包茶');
  assert.equal(findValue(res, 'chill'), '50 ml 冰水 ＋ 100 g 冰塊');
  assert.equal(findValue(res, 'coffee'), '2 g');
  assert.equal(findValue(res, 'powder'), '30 g');
  assert.equal(findValue(res, 'lock_ice'), '80～100 g');
  assert.equal(res.fill.level, 'safe');
  assert.ok(res.items.find((i) => i.key === 'coffee').label.startsWith('3.'));
  assert.ok(res.items.find((i) => i.key === 'powder').label.startsWith('4.'));
  assert.ok(res.items.find((i) => i.key === 'lock_ice').label.startsWith('5.'));
});

test('忘記冷泡急冷法（800 ml 大杯奶粉版）補償 2 包茶包吸水後精準還原 450 ml 冰茶底，終溫 < 6°C 防結塊', () => {
  const res = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', brewMode: 'hot_powder' });
  assert.equal(findValue(res, 'hot_tea'), '150 ml 熱水 ＋ 2 包茶');
  assert.equal(findValue(res, 'chill'), '170 ml 冰水 ＋ 150 g 冰塊');
  assert.ok(res.badges.some((b) => b.includes('450 ml')), '急冷後應精準還原約 450 ml 冰茶底');
  // 熱平衡驗證：130 ml 實得熱茶(95°C) + 170 ml 冰水(4°C) + 150 g 冰塊(0°C, 融化潛熱 80 cal/g)
  const netCal = 130 * 95 + 170 * 4 - 150 * 80;
  const finalTempC = netCal / (130 + 170 + 150);
  assert.ok(finalTempC < 6, `急冷終溫應低於 6°C，算得 ${finalTempC.toFixed(1)}°C`);
});

test('忘記冷泡急冷法（300 ml 小杯與 400 ml 鮮奶版鴛鴦）合理縮放且料表編號完整', () => {
  const smallHot = calc.calculateRecipe({ targetMl: 300, drinkId: 'milk_tea', brewMode: 'hot_powder' });
  assert.equal(findValue(smallHot, 'hot_tea'), '80 ml 熱水 ＋ 1 包茶');
  assert.ok(smallHot.fill.withIceMl <= 320, `300 ml 急冷不應放大成 380 ml，實得 ${smallHot.fill.withIceMl}`);

  const freshYY = calc.calculateRecipe({ targetMl: 400, drinkId: 'yuanyang', brewMode: 'hot_fresh_milk' });
  assert.equal(findValue(freshYY, 'fresh_milk'), '150 ml');
  assert.ok(freshYY.items.find((i) => i.key === 'coffee').label.startsWith('1b.'), '鮮奶版鴛鴦咖啡粉應有明確步驟編號 1b.');
  assert.equal(freshYY.fill.level, 'safe');
});

test('無茶品項（冰奶咖／小朋友純牛奶）自動忽略熱萃急冷模式', () => {
  const latte = calc.calculateRecipe({ targetMl: 400, drinkId: 'latte', brewMode: 'hot_powder' });
  assert.equal(latte.brewMode, 'cold');
  assert.equal(latte.controls.showBrewMode, false);
});

test('自訂目標容量極端邊界防呆（夾緊於 300~900 ml，900 ml 單人泡滿時水位觸發偏滿提醒）', () => {
  assert.equal(calc.clampTargetMl(100), 300);
  assert.equal(calc.clampTargetMl(2000), 900);
  assert.equal(calc.clampTargetMl('abc'), 800);

  const maxSolo = calc.calculateRecipe({ targetMl: 900, drinkId: 'yuanyang' });
  assert.ok(maxSolo.fill.fillPct > 85);
  assert.notEqual(maxSolo.fill.level, 'safe');
});

test('雙人配方區分主杯無冰水位與分杯含冰成品量', () => {
  const adults = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', shareMode: 'share_two' });
  assert.equal(adults.fill.withIceMl, 547);
  assert.equal(adults.fill.finishPerCupMl, 383);

  const kids = calc.calculateRecipe({ drinkId: 'kids_milk', kidsServings: 2, kidsIce: true });
  assert.equal(kids.fill.withIceMl, 445);
  assert.equal(kids.fill.finishPerCupMl, 266);

  const noIce = calc.calculateRecipe({ drinkId: 'kids_milk', kidsServings: 2 });
  assert.equal(noIce.fill.finishPerCupMl, 223);
  assert.equal(noIce.fill.meltedMl, 445);
});

test('熱萃急冷頁微調控制：800 ml 奶粉版支援濃奶減水與鴛鴦咖啡粉切換，鮮奶版隱藏濃奶微調', () => {
  const yyRich = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', brewMode: 'hot_powder', coffeeG: 1, richerMilk: true });
  assert.equal(yyRich.controls.showRicherMilk, true);
  assert.equal(yyRich.controls.coffeeOptions.length, 2);
  assert.equal(findValue(yyRich, 'coffee'), '1 g');
  assert.equal(findValue(yyRich, 'chill'), '120 ml 冰水 ＋ 150 g 冰塊');

  const yyFresh = calc.calculateRecipe({ targetMl: 800, drinkId: 'yuanyang', brewMode: 'hot_fresh_milk', coffeeG: 1 });
  assert.equal(yyFresh.controls.showRicherMilk, false);
  assert.equal(yyFresh.controls.coffeeOptions.length, 2);
  assert.equal(findValue(yyFresh, 'coffee'), '1 g');

  const mt400 = calc.calculateRecipe({ targetMl: 400, drinkId: 'milk_tea', brewMode: 'hot_powder' });
  assert.equal(mt400.controls.showRicherMilk, false);
  assert.equal(mt400.controls.coffeeOptions.length, 0);
});
