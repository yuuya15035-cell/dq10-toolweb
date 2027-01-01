// 職人アシスト用。出目は確率ではなく、会心等を除いて取り得る数値の集合。
(() => {
  "use strict";
  const host = document.getElementById("craftPower");
  if (!host) return;

  const jobs = new Map([
    ["裁縫職人", "裁縫"], ["木工職人", "木工"], ["調理職人", "調理"],
    ["武器職人", "鍛冶"], ["防具職人", "鍛冶"], ["道具職人", "鍛冶"],
  ]);
  const settings = {
    裁縫: {
      title: "ぬいパワー", axis: "ぬいパワー", columns: ["弱い", "ふつう", "強い", "最強"],
      note: "ねらいぬい・ヨコぬい・滝のぼり・たすきぬい・逆たすきぬい・水平ぬい・大滝のぼりは、1マスごとに「ぬう」と同じ範囲です。",
      exclude: "会心・しつけがけ・布の特殊効果を除く",
    },
    木工: {
      title: "削る数値", axis: "木目", columns: ["順目", "逆目"],
      note: "順目は木目に沿う方向、逆目は木目を横切る方向です。昇竜彫りは下、大河彫りは左、流星彫りは左下が強い部分です。",
      exclude: "会心・くさび打ち・木材の特殊効果を除く",
    },
    調理: {
      title: "焼き加減", axis: "火力", columns: ["弱火", "通常", "強火"],
      note: "1ターンで焼ける量です。中央の上下左右は「上下左右」、火力が上がったマスは位置にかかわらず「火力上昇マス」を参照してください。",
      exclude: "会心・半熟封じ・完熟封じ・焼き戻しを除く",
    },
    鍛冶: {
      title: "打つ数値", axis: "温度", columns: Array.from({ length: 40 }, (_, i) => (2000 - i * 50) + "℃"),
      note: "打つ直前の温度を選んでください。2,000℃以上は2,000℃と同じです。みだれ打ちは1回ごとの値です。",
      exclude: "会心・地金の特殊効果を除く",
    },
  };
  const tips = new Map([
    ["糸ほぐし", "縫いすぎた数値を戻す量です。"],
    ["巻きこみ・中心", "巻きこみぬいの中心マスの値です。上下左右は「巻きこみ・周囲」を参照してください。"],
    ["巻きこみ・周囲", "巻きこみぬいの上下左右のマスは半かげんぬいと同じ範囲です。"],
    ["たたく", "ねらい打ちで会心が出なかった場合も同じ範囲です。"],
    ["てかげん打ち", "弱ねらい打ちで会心が出なかった場合も同じ範囲です。"],
    ["上下打ち・左右打ち", "ななめ打ち・4連打ち・上下ねらい打ちも同じ範囲です。"],
    ["2倍打ち", "超4連打ちも1マスごとに同じ範囲です。"],
    ["熱風おろし", "打った後で温度が150℃下がります。100℃以下は未確認です。"],
  ]);

  const modal = document.createElement("dialog");
  modal.className = "cp-modal";
  modal.setAttribute("aria-labelledby", "cp-title");
  document.body.append(modal);
  let job = "";
  let equipment = null;
  let table;
  let pending;
  let temperature = "1000℃";
  let opener;
  const range = (values) => values.length ? values[0] + "〜" + values[values.length - 1] : "未確認";
  const actionLabel = () => job === "調理" ? "マスの位置" : "技";
  const options = (list, selected) => list.map((s) =>
    `<option${selected === s ? " selected" : ""}>${escapeHtml(s)}</option>`
  ).join("");

  // CSVのvalues列は重複を除いた昇順。糸ほぐしは戻す量を正の数で保持する。
  function parsePower(lines) {
    const groups = new Map();
    if (lines[0] !== "job,technique,condition,values") throw new Error("技の数値表のヘッダーが不正です");
    for (const line of lines.slice(1)) {
      const [group, skill, condition, raw] = parseCsvLine(line);
      const values = raw.trim().split(/ +/).map(Number);
      if (!Object.prototype.hasOwnProperty.call(settings, group) || !skill || !settings[group].columns.includes(condition) ||
          values.some((n, i) => !Number.isSafeInteger(n) || n < 1 || (i && n <= values[i - 1]))) {
        throw new Error("技の数値が不正です");
      }
      if (!groups.has(group)) groups.set(group, new Map());
      const skills = groups.get(group);
      if (!skills.has(skill)) skills.set(skill, new Map());
      const byCondition = skills.get(skill);
      if (byCondition.has(condition)) throw new Error("技と条件が重複しています");
      byCondition.set(condition, values);
    }
    for (const [group, config] of Object.entries(settings)) {
      const skills = groups.get(group);
      if (!skills?.size) throw new Error("職人のデータがありません");
      for (const data of skills.values()) {
        const keys = group === "鍛冶" ? ["1000℃"] : config.columns;
        if (keys.some((key) => !data.has(key))) throw new Error("技の条件が不足しています");
      }
    }
    return groups;
  }

  function rolls(skill, condition) {
    const data = table.get(job).get(skill);
    if (job !== "鍛冶") return data.get(condition);
    const temp = parseInt(condition, 10);
    if (skill === "熱風おろし" && temp < 150) return [];
    // 特技ごとの丸めを済ませた1000℃の値に温度補正。低温では同じ出目をまとめる。
    return [...new Set(data.get("1000℃").map((n) => Math.ceil(n * (1000 + temp) / 2000)))];
  }

  // セット内で布が異なるため、部位ごとの正式な品名で照合する。
  const fabrics = new Map([
    ["再生布", {
      color: "green", title: "再生布（緑）", summary: "4手ごとに1マスが12〜16回復",
      detail: "基準値に対して最も縫い進んだ1マスが<strong>12〜16回復</strong>します。未着手のマスと黄色いマス（誤差±4以内）は対象外です。",
      example: "基準値100に対して114まで縫った場合、14戻ればぴったり100です。",
    }],
    ["虹布", {
      color: "rainbow", title: "虹布（集中力変化）", summary: "消費半減と1.5倍＋会心率アップが交互",
      detail: "5・13・21手目…は<strong>消費集中力が半分</strong>。<br>9・17・25手目…は<strong>消費集中力が1.5倍</strong>になり、会心率も上がります。",
      example: "「ぬう」の消費集中力は通常5、半減時は3、会心率アップ時は8です。",
    }],
    ["ピンク布", {
      color: "pink", title: "ピンク布（会心布・光布）", summary: "光る1マスは威力2倍・会心率アップ",
      detail: "黄色いマス以外からランダムに1マスが光ります。その手で光ったマスを縫うと、<strong>威力が2倍</strong>になり、会心率も上がります。",
      example: "会心が出なくても威力は2倍です。残りが少ないマスの縫いすぎに注意しましょう。",
    }],
    ["通常布", {
      color: "plain", title: "通常布（黄）", summary: "布による特殊効果なし",
      detail: "布による回復や消費集中力の変化、マスの発光はありません。",
    }],
  ]);
  let fabricByName;
  let loadingFabrics = false;

  function updateFabric() {
    const button = host.querySelector(".cp-fabric");
    if (!button || job !== "裁縫") return;
    const type = fabricByName?.get(equipment.name);
    const info = fabrics.get(type);
    const status = fabricByName ? "布の種類は未確認" : loadingFabrics ? "布の種類を確認中" : "布の種類を取得できません";
    button.dataset.color = info?.color || "";
    button.innerHTML = info
      ? `<strong>${type}</strong><span>${info.summary}</span><b>詳細 ›</b>`
      : `<span>${status}</span><b>布の効果一覧 ›</b>`;
  }

  async function loadFabrics() {
    if (fabricByName || loadingFabrics) return;
    loadingFabrics = true;
    try {
      const lines = await fetchCsvLines("data/sewing_fabrics.csv?v=20270101");
      const data = new Map();
      if (lines[0] !== "item_name,fabric" || lines.length < 2) throw new Error("布の一覧が不正です");
      for (const line of lines.slice(1)) {
        const fields = parseCsvLine(line);
        const [name, type] = fields;
        if (fields.length !== 2 || !name || data.has(name) || !fabrics.has(type)) throw new Error("布のデータが不正です");
        data.set(name, type);
      }
      fabricByName = data;
    } catch (error) {
      console.warn("裁縫の布を読み込めませんでした", error);
    } finally {
      loadingFabrics = false;
      updateFabric();
      if (modal.open && modal.querySelector(".cp-fabrics")) renderFabrics();
    }
  }

  function renderFabrics() {
    const current = fabricByName?.get(equipment.name);
    const ordered = [...fabrics].sort(([a], [b]) => Number(b === current) - Number(a === current));
    const status = current || (fabricByName ? "布の種類は未確認" : loadingFabrics ? "確認中" : "布の種類を取得できません");
    modal.querySelector(".cp-fabrics").innerHTML = `
      <p class="cp-item">${escapeHtml(equipment.name)}　／　${status}</p>
      <p class="cp-hint">特殊効果は4手ごとに発動します（5・9・13・17手目…の開始時）。</p>
      ${ordered.map(([type, info]) => `
        <section data-color="${info.color}"${type === current ? ' class="cp-selected"' : ""}>
          <h4>${info.title}${type === current ? "<small>選択中</small>" : ""}</h4>
          <p>${info.detail}</p>
          ${info.example ? `<p class="cp-note">${info.example}</p>` : ""}
        </section>`).join("")}`;
  }

  function renderQuick() {
    const cfg = settings[job];
    const forge = job === "鍛冶";
    const columns = forge ? [temperature] : cfg.columns;
    const skills = Array.from(table.get(job).keys());
    const rows = skills.map((skill, i) => {
      const cells = columns.map((c) => {
        const display = range(rolls(skill, c));
        return `<td><button type="button" data-row="${i}" data-condition="${c}" aria-haspopup="dialog"
          aria-label="${escapeHtml(skill)} ${c} ${display}の詳細">${display}</button></td>`;
      }).join("");
      return `<tr${skill === "糸ほぐし" ? ' class="cp-return"' : ""}><th scope="row">${escapeHtml(skill)}${skill === "糸ほぐし" ? "<small> 戻す量</small>" : ""}</th>${cells}</tr>`;
    }).join("");
    host.dataset.job = job;
    host.innerHTML = `
      <div class="cp-head"><h3 id="craftPowerTitle">${cfg.title}早見表</h3>
        ${forge ? `<label>温度 <select id="cp-temp">${options(cfg.columns, temperature)}</select></label>` : ""}
        <button type="button" class="cp-more" aria-haspopup="dialog">数値を選んで詳細を見る ›</button>
      </div>
      ${job === "裁縫" ? '<button type="button" class="cp-fabric" aria-haspopup="dialog"></button>' : ""}
      <table class="cp-table"><thead><tr><th scope="col">${actionLabel()}</th>${columns.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody></table>`;
    if (job === "裁縫") updateFabric();
    host.hidden = false;
  }

  function renderDetail() {
    const skill = modal.querySelector("#cp-skill").value;
    const condition = modal.querySelector("#cp-condition").value;
    const cfg = settings[job];
    const values = rolls(skill, condition);
    const current = cfg.columns.indexOf(condition);
    const start = Math.min(Math.max(0, current - 2), Math.max(0, cfg.columns.length - 5));
    const rows = cfg.columns.slice(start, start + 5).map((key) => {
      const ns = rolls(skill, key);
      return `<tr${key === condition ? ' class="cp-current" aria-current="true"' : ""}><th scope="row">${key}</th><td>${range(ns)}</td><td>${ns.join(" ") || "—"}</td></tr>`;
    }).join("");
    let hint = tips.get(skill) || "";
    if (values.length && values.every((n) => n % 2 === 0)) {
      hint += " この条件で出るのは偶数だけです。";
    }
    modal.querySelector(".cp-detail").innerHTML = `
      <div class="cp-result"><div class="cp-head"><strong>${skill === "糸ほぐし" ? "戻す量" : "出る数値"}</strong><span>1マスあたり　<b>${range(values)}</b></span></div>
        <div class="cp-rolls">${values.map((v) => `<b>${v}</b>`).join("")}</div>
        ${hint ? `<p class="cp-hint">${escapeHtml(hint)}</p>` : ""}
      </div>
      <h4>${escapeHtml(skill)}の出目を比較</h4>
      <table class="cp-table"><thead><tr><th scope="col">${cfg.axis}</th><th scope="col">範囲</th><th scope="col">出る数値</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="cp-note">${cfg.note}</p><p class="cp-note">※ ${cfg.exclude}参考値です。</p>`;
  }

  host.addEventListener("change", (event) => {
    if (event.target.id !== "cp-temp") return;
    temperature = event.target.value;
    renderQuick();
    host.querySelector("#cp-temp").focus({ preventScroll: true });
  });
  host.addEventListener("click", (event) => {
    // 行見出しからも、その技の代表条件に直接移動できる。
    const row = event.target.closest("tbody tr");
    const defaultIndex = job === "裁縫" || job === "調理" ? 1 : 0;
    const button = event.target.closest("button") || row?.querySelectorAll("button")[defaultIndex] ||
      (event.target.closest(".cp-table, #craftPowerTitle") && host.querySelector(".cp-more"));
    if (!button || modal.open) return;
    if (button.matches(".cp-fabric")) {
      opener = button;
      void loadFabrics();
      modal.innerHTML = `
        <button type="button" class="bazaar-detail-modal-close" aria-label="閉じる" autofocus>×</button>
        <h3 id="cp-title">布の種類と特殊効果</h3><div class="cp-fabrics" aria-live="polite"></div>`;
      renderFabrics();
      modal.showModal();
      modal.scrollTop = 0;
      return;
    }
    if (!table) { void loadPower(); return; }
    const skills = Array.from(table.get(job).keys());
    const cfg = settings[job];
    const skill = skills[Number(button.dataset.row || 0)];
    const condition = button.dataset.condition || (job === "鍛冶" ? temperature : cfg.columns[defaultIndex]);
    opener = button;
    modal.innerHTML = `
      <button type="button" class="bazaar-detail-modal-close" aria-label="閉じる" autofocus>×</button>
      <h3 id="cp-title">${cfg.title}の詳細</h3><p class="cp-item">${escapeHtml(equipment.craftsman)}　／　${escapeHtml(equipment.name)}</p>
      <div class="cp-controls">
        <label>${actionLabel()}<select id="cp-skill">${options(skills, skill)}</select></label>
        <label>${cfg.axis}<select id="cp-condition">${options(cfg.columns, condition)}</select></label>
      </div><div class="cp-detail" aria-live="polite"></div>`;
    renderDetail();
    modal.showModal();
    modal.scrollTop = 0;
  });
  modal.addEventListener("change", renderDetail);
  modal.addEventListener("click", (event) => {
    if (event.target.closest(".bazaar-detail-modal-close")) modal.close();
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
  });
  modal.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  window.addEventListener("popstate", () => { if (modal.open) modal.close(); });

  async function loadPower() {
    if (pending) return;
    pending = true;
    try {
      table = parsePower(await fetchCsvLines("data/craft_power.csv?v=20270101"));
      if (job) renderQuick();
    } catch (error) {
      console.warn("職人の早見表を読み込めませんでした", error);
      if (job) {
        host.innerHTML = '<button type="button">早見表を再読み込み</button>';
        host.hidden = false;
      }
    } finally {
      pending = false;
    }
  }

  window.renderCraftPower = (item) => {
    if (modal.open && equipment?.id !== item?.id) modal.close();
    equipment = item;
    const next = jobs.get(item?.craftsman) || "";
    if (next === "裁縫" && next !== job) void loadFabrics();
    if (next === job && !host.hidden) {
      if (job === "裁縫") updateFabric();
      return;
    }
    job = next;
    host.hidden = true;
    if (!job) return;
    if (table) renderQuick();
    else void loadPower();
  };
})();
