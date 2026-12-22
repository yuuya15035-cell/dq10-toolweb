(() => {
  "use strict";

  // 公式の切替タグは公開ページごとに1回だけ実行する。タブ切替時には再取得しない。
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
    slot.appendChild(document.importNode(tag.content, true));
  };
  document.head.appendChild(link);
})();
