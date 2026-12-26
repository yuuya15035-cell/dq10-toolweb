// 日足の期間騰落率ではなく、素材カードの最新の「前回比」でグラフ全体を色分けする。
(() => {
  "use strict";
  // 履歴の配列と素材を対応させる。日足のデータや保存用CSVは変更しない。
  const materialKeys = new WeakMap();
  function withMaterialKey(getHistory) {
    return (materialKey, ...args) => {
      const history = getHistory(materialKey, ...args);
      materialKeys.set(history, materialKey);
      return history;
    };
  }
  getBazaarHistoryForRange = withMaterialKey(getBazaarHistoryForRange);
  getBazaarHistoryForMonth = withMaterialKey(getBazaarHistoryForMonth);

  const buildChart = buildBazaarSparklineSvg;
  buildBazaarSparklineSvg = function buildPriceChart(history, options = {}) {
    const row = getBazaarRowByMaterialKey(materialKeys.get(history));
    const tone = getBazaarChangeToneClass(getBazaarRowChangeRate(row));
    const svg = buildChart(history, {
      ...options,
      stroke: "var(--bazaar-trend)",
      areaFill: "var(--bazaar-trend)",
    });
    return svg.replace(/class="bazaar-mini-chart-svg is-\w+"/,
      `class="bazaar-mini-chart-svg ${tone}"`);
  };

  // 初期表示がスクリプトの読み込みより早かった場合も同じ色を適用する。
  if (activeTabId === "bazaar" && document.querySelector(".bazaar-card .bazaar-mini-chart-svg")) {
    renderBazaarPrices();
  }
  if (activeBazaarDetailModalKey) void openBazaarDetailModal(activeBazaarDetailModalKey);
})();
