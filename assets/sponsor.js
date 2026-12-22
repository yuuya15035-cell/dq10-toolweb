(() => {
  "use strict";

  // 個別ページは共通スクリプトから、トップページと同じ非同期タグを一度だけ設置。
  const main = document.querySelector("main");
  if (!main || location.hostname !== "dq10tools.com" || document.getElementById("toolSponsor")) return;
  if (location.pathname.startsWith("/admin-bazaar/") || main.classList.contains("is-admin-bazaar-mode")) return;

  const slot = document.createElement("aside");
  slot.id = "toolSponsor";
  slot.setAttribute("aria-label", "広告");
  const label = document.createElement("span");
  label.textContent = "広告";
  slot.appendChild(label);

  const tag = document.createElement("template");
  tag.innerHTML = `<!-- admax -->
<div class="admax-switch" data-admax-id="02cab792fb76665b8428047aa2555e02" style="display:inline-block;"></div>
<script type="text/javascript">
(admaxads = window.admaxads || []).push({admax_id: "02cab792fb76665b8428047aa2555e02",type: "switch"});</script>
<script type="text/javascript" charset="utf-8" src="https://adm.shinobi.jp/st/t.js" async></script>
<!-- admax -->`;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/assets/sponsor.css";
  link.onload = () => {
    if (!main.isConnected || document.getElementById(slot.id)) return;
    main.after(slot);
    // 動的に追加するスクリプトも発行順に実行する。
    for (const node of tag.content.children) {
      if (node.tagName !== "SCRIPT") {
        slot.appendChild(node.cloneNode(true));
        continue;
      }
      const script = document.createElement("script");
      for (const attr of node.attributes) script.setAttribute(attr.name, attr.value);
      script.textContent = node.textContent;
      slot.appendChild(script);
    }
  };
  document.head.appendChild(link);
})();
