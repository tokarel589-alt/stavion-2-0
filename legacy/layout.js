document.addEventListener("DOMContentLoaded", () => {

  const pageTitle = document.body.dataset.pageTitle || "STAVION";
  const pageSection = document.body.dataset.pageSection || "";

  const shell = document.getElementById("app-shell");

  shell.innerHTML = `
    <div class="app">

      <aside class="sidebar">
        <div class="logo">STAVION</div>
        <nav class="menu">
          <a href="index.html" class="${pageSection==="dashboard"?"active":""}">Dashboard</a>
          <a href="zakazky.html" class="${pageSection==="zakazky"?"active":""}">Zakázky</a>
          <a href="cenik.html" class="${pageSection==="cenik"?"active":""}">Ceník</a>
          <a href="nabidky.html" class="${pageSection==="nabidky"?"active":""}">Nabídky</a>
          <a href="faktury.html" class="${pageSection==="faktury"?"active":""}">Faktury</a>
          <a href="poptavky.html" class="${pageSection==="poptavky"?"active":""}">Poptávky</a>
        </nav>
      </aside>

      <div class="main">

        <div class="topbar">
          <div>${pageTitle}</div>
          <button class="btn">+ Akce</button>
        </div>

        <div class="content">
          <div id="page-content"></div>
        </div>

      </div>

    </div>
  `;

});