// 日付順・同日重複除去済みの日足だけを使い、グラフ全体を前日比で色分けする。
(() => {
  "use strict";
  function getDailyChartTone(history) {
    if (!Array.isArray(history) || history.length < 2) return "is-neutral";
    const latest = history[history.length - 1];
    const previous = history[history.length - 2];
    // 欠測日をまたいだ値動きは前日比として扱わない。
    if (latest.timestamp - previous.timestamp !== 86400000) return "is-neutral";
    if (latest.price > previous.price) return "is-positive";
    if (latest.price < previous.price) return "is-negative";
    return "is-neutral";
  }

  const buildChart = buildBazaarSparklineSvg;
  buildBazaarSparklineSvg = function buildPriceChart(history, options = {}) {
    const tone = getDailyChartTone(history);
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
