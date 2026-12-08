# 15_Daily-Drink-Calculator 專案專屬規則

本專案為零外部依賴之手機專用離線冰飲配比速查與防溢校核工具，提供 GitHub Pages PWA 版本與單檔離線 HTML 版本。

## 專屬邊界
- **零外部相依**：核心網頁不引入外部 CDN、Web Fonts 或前端框架，確保手機完全離線即可使用。
- **參數集中與物理校核**：所有飲品配方、體積係數、水位警戒值與急冷熱平衡規則一律集中維護於 `js/recipes.js`，禁止散落魔術數字於 UI 層。
- **單檔同步規範**：任何修改 `index.html`、`styles.css`、`js/recipes.js` 或 `js/app.js` 後，必須執行 `node scripts/build-standalone.mjs` 重新產出 `standalone/daily-drink-calculator.html`，並執行 `node --test tests/recipes.test.mjs` 驗證全部測試通過。
- **介面極簡原則**：對齊 `design-system/mobile-series`（暖紙手帳觸感系），維持手機單屏「杯容選擇 → 2×2 精簡飲品卡（點開底部抽屜）＋底部 3 頁導航（選飲品／熱萃急冷／食安禁忌）」結構，不堆疊長頁面與非必要統計面板。
