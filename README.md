# 每日冰飲配比手帳（Daily Drink Calculator）

> 線上即用（支援手機加入主畫面離線 PWA）：<https://lianghao02.github.io/Daily-Drink-Calculator/>

在手機上選擇配方杯量，一次比較冰奶咖、冰奶茶、冰鴛鴦與小朋友純牛奶。各卡顯示主要用量及預估成品量，點開可查看完整配比、900 ml 搖搖杯水位與沖泡順序。介面沿用 LiangHao Mobile Series 的暖紙手帳風格。

---

## 核心特色

- **選容量、比配方**：一鍵選擇 400／500／600／750／800 ml，也可自訂 300～900 ml。700 ml 起可選 1 人獨享或 2 人分裝。選擇的容量用來套用配方，成品量依原料和冰量估算。
- **點卡片看步驟**：展開完整用量與搖搖杯水位，需要時再開啟「微調配方」。兩人份卡片顯示每杯含冰估量，詳情的水位條顯示分裝前主杯的水位。小朋友純牛奶的份數可獨立設定。
- **熱萃急冷與食安**：首頁顯示日常配方。忘記事先冷泡時，從冰奶茶或冰鴛鴦詳情點「改用熱萃急冷」，即可帶著所選杯量與飲品進入急冷頁，再選奶粉或鮮奶版。茶湯降溫速度會隨初始溫度與冰量而變，步驟會提醒先開蓋攪拌再確認冷卻。食安頁可速查冷藏、室溫放置與清潔原則。
- **雙離線模式**：GitHub Pages 版顯示「離線就緒」後可在斷網時開啟，也提供免安裝的單檔 HTML。介面、字型與圖示皆可離線使用。

---

## 手機離線使用方式

### 方式 A：GitHub Pages ＋ 加入手機主畫面（推薦）
1. 手機瀏覽器開啟 <https://lianghao02.github.io/Daily-Drink-Calculator/>
2. 加到主畫面後即可像原生 App 一樣全螢幕離線使用：
   - **iOS Safari**：點下方「分享」→「加入主畫面」
   - **Android Chrome**：點右上角選單 →「安裝應用程式／加到主畫面」
3. 內建 `sw.js`（Network-First＋離線快取回退），連線時優先載入線上檔案，斷網時讀取既有快取，並以 `localStorage` 記憶上次常用容量與濃淡設定。

### 方式 B：單檔本機離線（免網路、免架站）
下載 [standalone/daily-drink-calculator.html](standalone/daily-drink-calculator.html) 傳到手機（LINE Keep／Google Drive／檔案 App），直接以瀏覽器開啟即可完整運作。

---

## 固定原料與主力器具
- **主力器具**：900 ml 不鏽鋼保冷搖搖杯（附不鏽鋼彈簧球）
- **咖啡**：雀巢金牌微研磨咖啡 120 g
- **奶粉**：紅牛特級即溶全脂奶粉 2.1 kg（30 g ≈ 國健署 1 份乳品）
- **紅茶**：天仁茗茶防潮包阿薩姆紅茶 2 g × 100 入（鮮奶版與自製優格共用鮮奶）

## 預計泡量與定案配比總表（900 ml 主力杯基準）

| 預計泡量 | 水／冷泡紅茶（4°C） | 紅牛全脂奶粉 | 雀巢咖啡粉（奶咖／鴛鴦） | 冰塊（最後放） | 說明 |
| --- | --- | --- | --- | --- | --- |
| **400 ml** | 250 ml | 30 g | 2 g（可調） | 100 g | 定案標準單杯（含冰 ~382 ml／全融 ~373 ml） |
| **500 ml** | 300 ml | 35 g | 2 g | 140 g | 1 人中杯（含冰 ~479 ml） |
| **600 ml** | 350 ml | 35 g | 2 g | 180 g | 1 人中大杯（含冰 ~573 ml） |
| **750 ml** | 400 ml | 40 g | 2 g | 200 g | 1 人大杯・濃奶比例（含冰 ~649 ml） |
| **800 ml（1 人獨享）** | 450 ml（濃奶切 400 ml） | 40 g | 2 g（大杯奶咖可切 3 g） | 200～250 g | 定案單人清爽大杯（含冰 ~721 ml／全融 ~701 ml） |
| **≥ 700 ml（2 人分著喝）** | 500 ml | 60 g | 4 g | 分杯各補 100 g | 主杯無冰搖勻 15 秒，分裝 2 杯後各補冰 |
| **小朋友純牛奶** | 200 ml（獨立 1 份） | 30 g | — | 不加冰／少冰 | 不受大人容量影響；抽屜內可切 2 份分 2 杯 |

---

## 專案結構

```text
.
├─ index.html                           # PWA 主頁面（底部 3 頁導航＋卡片底部抽屜）
├─ styles.css                           # Mobile Series 暖紙手帳樣式系統
├─ manifest.webmanifest                 # PWA 應用程式清單
├─ sw.js                                # Service Worker（Network-First＋離線快取）
├─ js/
│  ├─ recipes.js                        # 配比、熱平衡與 900 ml 防溢校核純函式引擎
│  └─ app.js                            # 互動狀態、底部抽屜與 localStorage 記憶
├─ icons/                               # SVG / PNG（192、512）離線圖示
├─ standalone/
│  └─ daily-drink-calculator.html       # 零外部請求單檔離線版（自動打包產出）
├─ scripts/
│  ├─ build-standalone.mjs              # 單檔離線版打包腳本
│  └─ generate-icons.mjs                # 零依賴 PNG 圖示產生器
└─ tests/
   └─ recipes.test.mjs                  # 公式、單調性與熱平衡自動化測試
```

## 開發與驗證指令

```powershell
# 重新產出 PWA PNG 圖示（僅圖示變更時）
node scripts/generate-icons.mjs

# 重新打包單檔離線版 standalone/daily-drink-calculator.html
node scripts/build-standalone.mjs

# 執行公式、300~900 ml 單調性與熱平衡單元測試（零外部套件）
node --test tests/recipes.test.mjs
```
