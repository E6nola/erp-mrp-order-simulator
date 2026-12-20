(() => {
  const STORAGE_KEY = "erp_mrp_simulator_v1";
  const STAGES = ["Order", "BoM Check", "Production", "QC", "GL Posted"];
  const STAGE_SHORT = ["Order", "BoM", "Prod", "QC", "GL"];

  const CATALOG = {
    "FG-DESK": {
      name: "Modular Ergonomic Workstation",
      salePrice: 1250,
      baseLeadDays: 4,
      bom: [
        {
          code: "SA-FRAME",
          name: "Steel Lift Frame Assembly",
          level: 1,
          qtyPer: 1,
          cost: 240,
          children: [
            { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 6, cost: 22 },
            { code: "RM-MOTOR", name: "Dual Actuator Motor Kit", level: 2, qtyPer: 1, cost: 108 }
          ]
        },
        {
          code: "SA-TOP",
          name: "Laminated Acoustic Top",
          level: 1,
          qtyPer: 1,
          cost: 190,
          children: [
            { code: "RM-PLY", name: "Birch Core Panel", level: 2, qtyPer: 2, cost: 65 },
            { code: "RM-EDGE", name: "ABS Edge Banding Roll", level: 2, qtyPer: 2, cost: 30 }
          ]
        }
      ]
    },
    "FG-RACK": {
      name: "42U Enterprise Server Rack",
      salePrice: 2400,
      baseLeadDays: 6,
      bom: [
        {
          code: "SA-CHASSIS",
          name: "Reinforced Rack Chassis",
          level: 1,
          qtyPer: 1,
          cost: 620,
          children: [
            { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 14, cost: 22 },
            { code: "RM-LOCK", name: "Biometric Latch Module", level: 2, qtyPer: 2, cost: 95 }
          ]
        },
        {
          code: "SA-PDU",
          name: "Smart Metered PDU Unit",
          level: 1,
          qtyPer: 2,
          cost: 230,
          children: [
            { code: "RM-CTRL", name: "IoT Power Telemetry Board", level: 2, qtyPer: 1, cost: 145 },
            { code: "RM-EDGE", name: "ABS Edge Banding Roll", level: 2, qtyPer: 2, cost: 30 }
          ]
        }
      ]
    },
    "FG-KIOSK": {
      name: "Self-Service Retail POS Kiosk",
      salePrice: 1780,
      baseLeadDays: 5,
      bom: [
        {
          code: "SA-BODY",
          name: "Anodized Aluminum Enclosure",
          level: 1,
          qtyPer: 1,
          cost: 360,
          children: [
            { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 5, cost: 22 },
            { code: "RM-PLY", name: "Birch Core Panel", level: 2, qtyPer: 1, cost: 65 }
          ]
        },
        {
          code: "SA-TERM",
          name: "Touch & NFC Terminal Core",
          level: 1,
          qtyPer: 1,
          cost: 410,
          children: [
            { code: "RM-CTRL", name: "IoT Power Telemetry Board", level: 2, qtyPer: 2, cost: 145 },
            { code: "RM-LOCK", name: "Biometric Latch Module", level: 2, qtyPer: 1, cost: 95 }
          ]
        }
      ]
    }
  };

  const DEFAULT_STOCK = {
    "RM-STEEL": { name: "Cold-Rolled Steel Tube (m)", qty: 46, unitCost: 22, target: 60 },
    "RM-MOTOR": { name: "Dual Actuator Motor Kit", qty: 7, unitCost: 108, target: 16 },
    "RM-PLY": { name: "Birch Core Panel", qty: 14, unitCost: 65, target: 24 },
    "RM-EDGE": { name: "ABS Edge Banding Roll", qty: 16, unitCost: 30, target: 24 },
    "RM-LOCK": { name: "Biometric Latch Module", qty: 8, unitCost: 95, target: 16 },
    "RM-CTRL": { name: "IoT Power Telemetry Board", qty: 9, unitCost: 145, target: 16 }
  };

  const DEFAULT_ORDERS = [
    { id: "SO-2601", customer: "PT Mandiri Digital", sku: "FG-DESK", qty: 3, stage: "BoM Check", reserved: false },
    { id: "SO-2602", customer: "CV Karya Sentosa", sku: "FG-KIOSK", qty: 2, stage: "Production", reserved: true },
    { id: "SO-2603", customer: "Bank Artha Prima", sku: "FG-RACK", qty: 2, stage: "QC", reserved: true },
    { id: "SO-2604", customer: "Universitas Dinus Lab", sku: "FG-DESK", qty: 5, stage: "Order", reserved: false },
    { id: "SO-2605", customer: "PT Samudra Cloud", sku: "FG-RACK", qty: 1, stage: "GL Posted", reserved: true }
  ];

  let activeStageFilter = "ALL";
  let lastFeedback = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createDefaultJournals() {
    return buildJournalForOrder(DEFAULT_ORDERS[4], "JE-1001", "Posted");
  }

  function defaultState() {
    return {
      selectedSku: "FG-DESK",
      selectedQty: 4,
      stock: JSON.parse(JSON.stringify(DEFAULT_STOCK)),
      orders: JSON.parse(JSON.stringify(DEFAULT_ORDERS)),
      journals: createDefaultJournals(),
      nextOrderNum: 2606,
      nextJournalNum: 1002
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.stock || !Array.isArray(parsed.orders) || !CATALOG[parsed.selectedSku]) {
        return defaultState();
      }
      return parsed;
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function setFeedback(tag, message) {
    lastFeedback = { tag, message };
    renderFeedback();
  }

  function renderFeedback() {
    const el = document.getElementById("actionFeedback");
    if (!el) return;
    if (!lastFeedback) {
      el.classList.add("is-empty");
      el.innerHTML = "";
      return;
    }
    el.classList.remove("is-empty");
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <span class="feedback-tag">${escapeHtml(lastFeedback.tag)}</span>
        <span>${escapeHtml(lastFeedback.message)}</span>
      </div>
    `;
  }

  function computeBomRows(sku, orderQty) {
    const product = CATALOG[sku];
    const rows = [];
    const rawTotals = {};

    product.bom.forEach((sub) => {
      const subGross = orderQty * sub.qtyPer;
      rows.push({
        code: sub.code,
        name: sub.name,
        level: 1,
        qtyPer: sub.qtyPer,
        gross: subGross,
        onHand: "Subassembly",
        shortfall: 0,
        cost: sub.cost
      });

      sub.children.forEach((rm) => {
        const rmPerFinished = sub.qtyPer * rm.qtyPer;
        const gross = orderQty * rmPerFinished;
        rawTotals[rm.code] = (rawTotals[rm.code] || 0) + gross;
        const onHand = state.stock[rm.code]?.qty ?? 0;
        const shortfall = Math.max(0, gross - onHand);
        rows.push({
          code: rm.code,
          name: rm.name,
          level: 2,
          qtyPer: rmPerFinished,
          gross,
          onHand,
          shortfall,
          cost: rm.cost
        });
      });
    });

    return { rows, rawTotals };
  }

  function getOrderCostAndPrice(order) {
    const prod = CATALOG[order.sku];
    let unitCost = 0;
    prod.bom.forEach((sub) => {
      sub.children.forEach((rm) => {
        unitCost += sub.qtyPer * rm.qtyPer * rm.cost;
      });
    });
    return {
      revenue: prod.salePrice * order.qty,
      cogs: unitCost * order.qty
    };
  }

  function buildJournalForOrder(order, jeId, status) {
    const { revenue, cogs } = getOrderCostAndPrice(order);
    return [
      { jeId, orderId: order.id, account: "1130 Accounts Receivable", status, debit: revenue, credit: 0 },
      { jeId, orderId: order.id, account: "4100 Custom Order Revenue", status, debit: 0, credit: revenue },
      { jeId, orderId: order.id, account: "5100 Cost of Goods Sold", status, debit: cogs, credit: 0 },
      { jeId, orderId: order.id, account: "1210 Finished Goods Inventory", status, debit: 0, credit: cogs }
    ];
  }

  function checkShortfallForOrder(order) {
    const { rawTotals } = computeBomRows(order.sku, order.qty);
    const missing = [];
    Object.entries(rawTotals).forEach(([code, reqQty]) => {
      const avail = state.stock[code]?.qty ?? 0;
      if (avail < reqQty) {
        missing.push({ code, needed: reqQty - avail });
      }
    });
    return { rawTotals, missing };
  }

  function formatMoney(v) {
    return "$" + Math.round(v).toLocaleString("en-US");
  }

  function padIndex(n) {
    return String(n).padStart(2, "0");
  }

  function advanceOrder(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const idx = STAGES.indexOf(order.stage);
    if (idx === -1 || idx >= STAGES.length - 1) return;

    const nextStage = STAGES[idx + 1];

    if (order.stage === "BoM Check" && !order.reserved) {
      const { rawTotals, missing } = checkShortfallForOrder(order);
      if (missing.length > 0) {
        setFeedback("BLOCKED", `${order.id} cannot enter Production until raw material shortfalls are procured.`);
        return;
      }
      Object.entries(rawTotals).forEach(([code, reqQty]) => {
        state.stock[code].qty -= reqQty;
      });
      order.reserved = true;
    }

    order.stage = nextStage;

    if (nextStage === "GL Posted") {
      const jeId = `JE-${state.nextJournalNum++}`;
      const newEntries = buildJournalForOrder(order, jeId, "Posted");
      state.journals = [...newEntries, ...state.journals];
      setFeedback("GL POSTED", `${order.id} settled to General Ledger under ${jeId} with balanced Revenue and COGS lines.`);
    } else if (nextStage === "Production") {
      setFeedback("RESERVED", `${order.id} cleared BoM Check. Raw materials deducted from INV-01 and moved to Production.`);
    } else {
      setFeedback("STAGE UPDATED", `${order.id} advanced to ${nextStage}.`);
    }

    saveState();
    render();
  }

  function procureForRawTotals(rawTotals, contextLabel) {
    let replenishedCount = 0;
    let addedUnits = 0;
    Object.entries(rawTotals).forEach(([code, gross]) => {
      const current = state.stock[code].qty;
      if (current < gross) {
        const targetQty = gross + 4;
        addedUnits += targetQty - current;
        state.stock[code].qty = targetQty;
        replenishedCount += 1;
      }
    });

    if (replenishedCount === 0) {
      setFeedback("STOCK CLEAR", `All raw materials for ${contextLabel} are already covered by on-hand stock.`);
      return;
    }

    saveState();
    setFeedback("PROCURED", `Replenished ${replenishedCount} raw material SKU(s) (+${addedUnits} units) for ${contextLabel}.`);
    render();
  }

  function procureBomShortfalls() {
    const { rawTotals } = computeBomRows(state.selectedSku, state.selectedQty);
    procureForRawTotals(rawTotals, `${state.selectedSku} (${state.selectedQty} units)`);
  }

  function procureOrderShortfalls(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const { rawTotals } = computeBomRows(order.sku, order.qty);
    procureForRawTotals(rawTotals, `${order.id} (${order.qty} x ${order.sku})`);
  }

  function renderSkuOptions() {
    const select = document.getElementById("skuSelect");
    select.innerHTML = Object.entries(CATALOG)
      .map(([code, prod]) => `<option value="${code}">${code} : ${prod.name} (${formatMoney(prod.salePrice)})</option>`)
      .join("");
    select.value = state.selectedSku;
    document.getElementById("qtyInput").value = state.selectedQty;

    document.querySelectorAll(".qty-disc").forEach((disc) => {
      const preset = Number(disc.getAttribute("data-qty"));
      const isMatch = preset === state.selectedQty;
      disc.classList.toggle("is-active", isMatch);
      disc.setAttribute("aria-pressed", String(isMatch));
    });
  }

  function renderBuilderBreakdown(rawTotals, shortfallItems, shortfallCost) {
    const prod = CATALOG[state.selectedSku];
    const { revenue, cogs } = getOrderCostAndPrice({ sku: state.selectedSku, qty: state.selectedQty });
    const margin = revenue - cogs;
    const marginPct = revenue > 0 ? ((margin / revenue) * 100).toFixed(1) : "0.0";
    const batchDays = prod.baseLeadDays + Math.floor((state.selectedQty - 1) / 4);
    const procureDays = shortfallItems > 0 ? 3 : 0;
    const totalLeadDays = batchDays + procureDays;

    document.getElementById("quotePreview").textContent = formatMoney(revenue);
    document.getElementById("breakdownCogs").textContent = formatMoney(cogs);
    document.getElementById("breakdownMargin").textContent = `${formatMoney(margin)} (${marginPct}%)`;

    const leadEl = document.getElementById("breakdownLeadTime");
    leadEl.textContent = procureDays > 0 ? `${totalLeadDays} Days (+${procureDays}d Procure)` : `${totalLeadDays} Days`;
    leadEl.classList.toggle("slab-val--solar", procureDays > 0);

    const gateEl = document.getElementById("breakdownGate");
    gateEl.textContent = shortfallItems > 0 ? `${shortfallItems} Shortfall(s)` : "Clear";
    gateEl.classList.toggle("slab-val--solar", shortfallItems > 0);

    const requiredSkuCount = Object.keys(rawTotals).length;
    const coveredCount = requiredSkuCount - shortfallItems;
    const readinessEl = document.getElementById("builderReadiness");
    readinessEl.innerHTML = `
      <div class="readiness-row">
        <span class="readiness-label">Unit Price / Cost</span>
        <span class="readiness-val tabular">${formatMoney(prod.salePrice)} / ${formatMoney(cogs / state.selectedQty)}</span>
      </div>
      <div class="readiness-row">
        <span class="readiness-label">BoM Coverage</span>
        <span class="readiness-val tabular">
          <span class="status-dot ${shortfallItems > 0 ? "status-dot--solar" : "status-dot--ink"}" aria-hidden="true"></span>
          ${coveredCount} / ${requiredSkuCount} Raw Materials Ready
        </span>
      </div>
      ${
        shortfallItems > 0
          ? `<div class="readiness-row">
               <span class="readiness-label">Procurement Gap</span>
               <span class="sn-badge sn-badge--solar tabular">${formatMoney(shortfallCost)} needed</span>
             </div>`
          : ""
      }
    `;
  }

  function renderBufferTape(rawTotals) {
    let readyUnits = 0;
    let requiredUnits = 0;
    let deficitUnits = 0;
    let totalOnHand = 0;
    let totalTarget = 0;

    Object.entries(state.stock).forEach(([code, item]) => {
      const target = item.target || DEFAULT_STOCK[code]?.target || 20;
      const onHand = item.qty;
      const req = rawTotals[code] || 0;
      const allocated = Math.min(onHand, req);
      const surplus = Math.max(0, onHand - allocated);
      const deficit = Math.max(0, Math.max(target, req) - onHand);

      readyUnits += surplus;
      requiredUnits += allocated;
      deficitUnits += deficit;
      totalOnHand += onHand;
      totalTarget += target;
    });

    const pool = Math.max(1, readyUnits + requiredUnits + deficitUnits);
    const readyPct = Math.round((readyUnits / pool) * 100);
    const reqPct = Math.round((requiredUnits / pool) * 100);
    const defPct = Math.max(0, 100 - readyPct - reqPct);

    document.getElementById("bufferTotalMeta").textContent = `${totalOnHand} on-hand / ${totalTarget} target units`;

    const tape = document.getElementById("bufferTape");
    tape.setAttribute(
      "aria-label",
      `Warehouse material buffer composition: ${readyPct}% ready surplus (${readyUnits} units), ${reqPct}% allocated to selected BoM (${requiredUnits} units), ${defPct}% buffer deficit (${deficitUnits} units).`
    );

    tape.innerHTML = `
      <div class="tape-seg tape-seg--ready" style="width:${readyPct}%">
        ${readyPct >= 18 ? `<span class="tape-seg-label">Ready</span>` : ""}
        ${readyPct >= 9 ? `<span class="tape-seg-pct">${readyPct}%</span>` : ""}
      </div>
      <div class="tape-seg tape-seg--reserved" style="width:${reqPct}%">
        ${reqPct >= 18 ? `<span class="tape-seg-label">BoM Req</span>` : ""}
        ${reqPct >= 9 ? `<span class="tape-seg-pct">${reqPct}%</span>` : ""}
      </div>
      <div class="tape-seg tape-seg--deficit" style="width:${defPct}%">
        ${defPct >= 18 ? `<span class="tape-seg-label">Deficit</span>` : ""}
        ${defPct >= 9 ? `<span class="tape-seg-pct">${defPct}%</span>` : ""}
      </div>
    `;

    document.getElementById("bufferLegend").innerHTML = `
      <div class="legend-item">
        <span class="legend-left"><span class="swatch swatch--ink" aria-hidden="true"></span>Ready Surplus</span>
        <span class="legend-val tabular">${readyUnits} u (${readyPct}%)</span>
      </div>
      <div class="legend-item">
        <span class="legend-left"><span class="swatch swatch--solar" aria-hidden="true"></span>BoM Allocated</span>
        <span class="legend-val tabular">${requiredUnits} u (${reqPct}%)</span>
      </div>
      <div class="legend-item">
        <span class="legend-left"><span class="swatch swatch--stone" aria-hidden="true"></span>Target Deficit</span>
        <span class="legend-val tabular">${deficitUnits} u (${defPct}%)</span>
      </div>
    `;
  }

  function renderBomTable() {
    const { rows, rawTotals } = computeBomRows(state.selectedSku, state.selectedQty);
    document.getElementById("bomSkuSummary").textContent = `${state.selectedSku} : ${state.selectedQty} unit${state.selectedQty === 1 ? "" : "s"}`;

    const tbody = document.getElementById("bomTableBody");
    tbody.innerHTML = rows
      .map((r) => {
        const isShortfall = r.level === 2 && r.shortfall > 0;
        const rowClass = r.level === 1 ? "row-l1" : isShortfall ? "row-shortfall" : "";
        const shortfallCell =
          r.level === 1
            ? `<span class="muted-cell">Sub-assy</span>`
            : isShortfall
            ? `<span class="sn-badge sn-badge--solar">-${r.shortfall} Shortfall</span>`
            : `<span class="sn-badge sn-badge--hairline"><span class="status-dot status-dot--ink" aria-hidden="true"></span>0 OK</span>`;

        const onHandCell =
          r.level === 1 ? `<span class="muted-cell">Sub-assy</span>` : String(r.onHand);

        return `
          <tr class="${rowClass}">
            <td>
              <div class="comp-cell ${r.level === 2 ? "comp-cell--l2" : ""}">
                <span class="lvl-tag lvl-tag--${r.level}">L${r.level}</span>
                <span class="code-strong">${r.code}</span>
                <span>${r.name}</span>
              </div>
            </td>
            <td class="num">${r.qtyPer}</td>
            <td class="num">${r.gross}</td>
            <td class="num">${onHandCell}</td>
            <td class="num">${shortfallCell}</td>
            <td class="num">${formatMoney(r.cost)}</td>
          </tr>`;
      })
      .join("");

    let shortfallItems = 0;
    let shortfallCost = 0;
    Object.entries(rawTotals).forEach(([code, gross]) => {
      const avail = state.stock[code]?.qty ?? 0;
      if (gross > avail) {
        shortfallItems += 1;
        shortfallCost += (gross - avail) * state.stock[code].unitCost;
      }
    });

    const sfCountEl = document.getElementById("kpiShortfallCount");
    sfCountEl.innerHTML = `<span class="status-dot ${shortfallItems > 0 ? "status-dot--solar" : "status-dot--ink"}" aria-hidden="true"></span>${shortfallItems}`;
    document.getElementById("kpiShortfallCost").textContent =
      shortfallItems > 0 ? `${formatMoney(shortfallCost)} to procure` : "$0 needed";

    const procureBtn = document.getElementById("procureShortfallBtn");
    procureBtn.classList.toggle("btn-solar", shortfallItems > 0);
    procureBtn.classList.toggle("btn-hairline", shortfallItems === 0);

    renderBuilderBreakdown(rawTotals, shortfallItems, shortfallCost);
    renderBufferTape(rawTotals);
  }

  function renderStockList() {
    const { rawTotals } = computeBomRows(state.selectedSku, state.selectedQty);
    const wrap = document.getElementById("stockList");
    wrap.innerHTML = Object.entries(state.stock)
      .map(([code, item], idx) => {
        const target = item.target || DEFAULT_STOCK[code]?.target || 20;
        const pct = Math.min(100, Math.round((item.qty / target) * 100));
        const req = rawTotals[code] || 0;
        const isDeficit = req > item.qty;
        const isLow = pct < 45;
        const statusBadge = isDeficit
          ? `<span class="sn-badge sn-badge--solar">Deficit -${req - item.qty}</span>`
          : isLow
          ? `<span class="sn-badge sn-badge--solar">Low Buffer</span>`
          : `<span class="sn-badge sn-badge--hairline"><span class="status-dot status-dot--ink" aria-hidden="true"></span>Nominal</span>`;

        return `
          <div class="stock-row ${isDeficit || isLow ? "is-attention" : ""}">
            <span class="row-idx">${padIndex(idx + 1)}</span>
            <div class="stock-info">
              <div class="stock-title">
                <span class="code-strong">${code}</span>
                <span>${item.name}</span>
              </div>
              <div class="stock-meta tabular">Unit cost ${formatMoney(item.unitCost)} &middot; Target ${target} u${req > 0 ? ` &middot; Active BoM ${req} u` : ""}</div>
            </div>
            <div class="stock-gauge-col">
              <div class="stock-gauge-head tabular">
                ${statusBadge}
                <span>${item.qty} / ${target} (${pct}%)</span>
              </div>
              <div class="stock-track" aria-hidden="true">
                <div class="stock-fill ${isDeficit || isLow ? "is-low" : ""}" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="stock-controls">
              <button type="button" class="stock-adj" data-code="${code}" data-delta="-5" aria-label="Decrease ${code} stock by 5">-5</button>
              <span class="stock-qty">${item.qty}</span>
              <button type="button" class="stock-adj" data-code="${code}" data-delta="10" aria-label="Increase ${code} stock by 10">+10</button>
            </div>
          </div>
        `;
      })
      .join("");

    wrap.querySelectorAll(".stock-adj").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-code");
        const delta = Number(btn.getAttribute("data-delta"));
        state.stock[code].qty = Math.max(0, state.stock[code].qty + delta);
        saveState();
        setFeedback("INVENTORY", `Adjusted ${code} (${delta > 0 ? "+" : ""}${delta} units). On-hand stock is now ${state.stock[code].qty}.`);
        render();
      });
    });
  }

  function getHighlightedStage() {
    if (activeStageFilter !== "ALL") return activeStageFilter;
    const wipOrder = state.orders.find((o) => o.stage === "BoM Check")
      || state.orders.find((o) => o.stage !== "GL Posted");
    return wipOrder ? wipOrder.stage : "GL Posted";
  }

  function renderPipelineStepper() {
    const wrap = document.getElementById("pipelineStepper");
    if (!wrap) return;
    const highlighted = getHighlightedStage();

    wrap.innerHTML = STAGES.map((st, idx) => {
      const count = state.orders.filter((o) => o.stage === st).length;
      const isActive = st === highlighted;
      const isSettled = st === "GL Posted" && !isActive;
      return `
        <button
          type="button"
          class="stage-step ${isActive ? "is-active" : ""} ${isSettled ? "is-settled" : ""}"
          data-stage="${st}"
          aria-pressed="${String(activeStageFilter === st)}"
        >
          <span class="stage-step-left">
            <span class="step-node-disc">${padIndex(idx + 1)}</span>
            <span class="step-label step-label--full">${st}</span>
            <span class="step-label step-label--short" aria-hidden="true">${STAGE_SHORT[idx]}</span>
          </span>
          <span class="step-count">${count}</span>
        </button>
      `;
    }).join("");

    wrap.querySelectorAll(".stage-step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const stage = btn.getAttribute("data-stage");
        activeStageFilter = activeStageFilter === stage ? "ALL" : stage;
        renderPipelineStepper();
        renderPipelineFilters();
        renderPipelineBoard();
      });
    });
  }

  function renderPipelineFilters() {
    const bar = document.getElementById("pipelineFilterBar");
    if (!bar) return;

    const allCount = state.orders.length;
    const buttons = [
      `<button type="button" role="tab" aria-selected="${String(activeStageFilter === "ALL")}" class="filter-disc ${activeStageFilter === "ALL" ? "is-selected" : ""}" data-filter="ALL">All (${allCount})</button>`
    ];

    STAGES.forEach((st, idx) => {
      const count = state.orders.filter((o) => o.stage === st).length;
      const selected = activeStageFilter === st;
      buttons.push(
        `<button type="button" role="tab" aria-selected="${String(selected)}" class="filter-disc ${selected ? "is-selected" : ""}" data-filter="${st}">${padIndex(idx + 1)} ${STAGE_SHORT[idx]} (${count})</button>`
      );
    });

    bar.innerHTML = buttons.join("");
    document.getElementById("pipelineStageSummary").textContent =
      activeStageFilter === "ALL" ? `All 5 Stages (${allCount})` : `Filtered: ${activeStageFilter}`;

    bar.querySelectorAll(".filter-disc").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeStageFilter = btn.getAttribute("data-filter");
        renderPipelineStepper();
        renderPipelineFilters();
        renderPipelineBoard();
      });
    });
  }

  function getNextActionLabel(stage) {
    if (stage === "Order") return "Start BoM Check";
    if (stage === "BoM Check") return "Reserve & Produce";
    if (stage === "Production") return "Send to QC";
    if (stage === "QC") return "Post to GL";
    return "Settled";
  }

  function renderPipelineBoard() {
    const board = document.getElementById("pipelineBoard");
    const visibleOrders =
      activeStageFilter === "ALL"
        ? state.orders
        : state.orders.filter((o) => o.stage === activeStageFilter);

    if (!visibleOrders.length) {
      board.innerHTML = `
        <div class="empty-state">
          <p>No production orders currently queued in <strong>${escapeHtml(activeStageFilter)}</strong>.</p>
          <button type="button" class="btn btn-hairline btn-compact" id="clearStageFilterBtn">Show All Stages</button>
        </div>
      `;
      const clearBtn = document.getElementById("clearStageFilterBtn");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          activeStageFilter = "ALL";
          renderPipelineStepper();
          renderPipelineFilters();
          renderPipelineBoard();
        });
      }
      return;
    }

    board.innerHTML = visibleOrders
      .map((order, idx) => {
        const { revenue } = getOrderCostAndPrice(order);
        const stageIdx = STAGES.indexOf(order.stage);
        const isPosted = order.stage === "GL Posted";
        const isBomGate = order.stage === "BoM Check" && !order.reserved;
        const check = isBomGate ? checkShortfallForOrder(order) : { missing: [] };
        const blocked = isBomGate && check.missing.length > 0;
        const actionLabel = getNextActionLabel(order.stage);

        const dotsHtml = STAGES.map((st, sIdx) => {
          let cls = "stage-dot";
          if (sIdx < stageIdx || (isPosted && sIdx === stageIdx)) {
            cls += " is-done";
          } else if (sIdx === stageIdx) {
            cls += " is-current";
          }
          return `<span class="${cls}" title="${st}" aria-hidden="true"></span>`;
        }).join("");

        return `
          <div class="order-row ${blocked ? "is-blocked" : ""}">
            <span class="row-idx">${padIndex(idx + 1)}</span>
            <div class="order-main">
              <div class="order-head-line">
                <span class="order-id">${escapeHtml(order.id)}</span>
                <span class="order-customer">${escapeHtml(order.customer)}</span>
              </div>
              <div class="order-spec-line tabular">
                <span>${order.qty} x ${order.sku}</span>
                <span>${formatMoney(revenue)}</span>
                ${order.reserved && !isPosted ? `<span class="muted-cell">&middot; Stock Reserved</span>` : ""}
              </div>
              ${
                blocked
                  ? `<div class="order-shortfall-note">
                       <span class="sn-badge sn-badge--solar">Blocked</span>
                       <span>Missing ${check.missing.map((m) => `${m.code} (-${m.needed})`).join(", ")}</span>
                     </div>`
                  : ""
              }
            </div>
            <div class="stage-progress">
              <div class="stage-dots">${dotsHtml}</div>
              <span class="stage-name-text">${padIndex(stageIdx + 1)} / ${order.stage}</span>
            </div>
            <div class="order-actions">
              <button type="button" class="btn btn-hairline btn-compact inspect-bom-btn" data-sku="${order.sku}" data-qty="${order.qty}" data-order-id="${order.id}">Inspect BoM</button>
              ${
                blocked
                  ? `<button type="button" class="btn btn-solar btn-compact procure-order-btn" data-order-id="${order.id}">Procure Stock</button>`
                  : isPosted
                  ? `<span class="sn-badge sn-badge--ink">GL Posted</span>`
                  : `<button type="button" class="btn ${order.stage === "QC" ? "btn-solar" : "btn-ink"} btn-compact advance-btn" data-order-id="${order.id}">${actionLabel}</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    board.querySelectorAll(".advance-btn").forEach((btn) => {
      btn.addEventListener("click", () => advanceOrder(btn.getAttribute("data-order-id")));
    });

    board.querySelectorAll(".procure-order-btn").forEach((btn) => {
      btn.addEventListener("click", () => procureOrderShortfalls(btn.getAttribute("data-order-id")));
    });

    board.querySelectorAll(".inspect-bom-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sku = btn.getAttribute("data-sku");
        const qty = Number(btn.getAttribute("data-qty")) || 1;
        const oid = btn.getAttribute("data-order-id");
        state.selectedSku = sku;
        state.selectedQty = qty;
        saveState();
        setFeedback("BOM LOADED", `Loaded ${oid} (${qty} x ${sku}) into the Multi-Level BoM Breakdown and Order Simulator.`);
        render();
      });
    });
  }

  function renderLedger() {
    const activeSettleCandidate =
      state.orders.find((o) => o.stage === "QC") ||
      state.orders.find((o) => o.stage !== "GL Posted");

    const previewBox = document.getElementById("glNextPreview");
    let previewRows = [];

    if (activeSettleCandidate) {
      previewRows = buildJournalForOrder(activeSettleCandidate, "PREVIEW", "Pending Settlement");
      const { revenue, cogs } = getOrderCostAndPrice(activeSettleCandidate);
      previewBox.innerHTML = `
        <div class="gl-preview-head">
          <span class="sn-badge sn-badge--solar">Next Settlement</span>
          <span>${escapeHtml(activeSettleCandidate.id)} (${escapeHtml(activeSettleCandidate.stage)})</span>
        </div>
        <div class="gl-preview-entries tabular">
          <span><strong>DR 1130</strong> AR ${formatMoney(revenue)} / <strong>CR 4100</strong> Revenue ${formatMoney(revenue)}</span>
          <span><strong>DR 5100</strong> COGS ${formatMoney(cogs)} / <strong>CR 1210</strong> Inventory ${formatMoney(cogs)}</span>
        </div>
      `;
    } else {
      previewBox.innerHTML = `
        <div class="gl-preview-head">
          <span class="sn-badge sn-badge--ink">All Settled</span>
          <span>Every active sales order has posted balanced entries to the General Ledger.</span>
        </div>
      `;
    }

    const allRows = [...previewRows, ...state.journals];
    const postedDebits = state.journals.reduce((s, r) => s + r.debit, 0);
    const postedCredits = state.journals.reduce((s, r) => s + r.credit, 0);
    const isBalanced = postedDebits === postedCredits;

    document.getElementById("glIntegrityBadge").textContent =
      `Trial Balance: ${formatMoney(postedDebits)} DR / ${formatMoney(postedCredits)} CR`;

    const balanceEl = document.getElementById("kpiLedgerBalance");
    balanceEl.innerHTML = `<span class="status-dot ${isBalanced ? "status-dot--ink" : "status-dot--danger"}" aria-hidden="true"></span>${isBalanced ? "Balanced" : "Variance"}`;
    document.getElementById("kpiDebitCreditTotals").textContent =
      `DR ${formatMoney(postedDebits)} = CR ${formatMoney(postedCredits)}`;

    const postedOrders = state.orders.filter((o) => o.stage === "GL Posted");
    const activeWipCount = state.orders.length - postedOrders.length;
    const postedRev = postedOrders.reduce((s, o) => s + getOrderCostAndPrice(o).revenue, 0);
    const totalPipelineRev = state.orders.reduce((s, o) => s + getOrderCostAndPrice(o).revenue, 0);

    document.getElementById("heroPipelineValue").textContent = formatMoney(totalPipelineRev);
    document.getElementById("heroStageTag").textContent =
      activeWipCount > 0 ? `${activeWipCount} WIP LIVE` : "ALL POSTED";
    document.getElementById("kpiActiveOrders").textContent = String(state.orders.length);
    document.getElementById("kpiOrderSub").textContent =
      `${state.orders.length} total orders (${activeWipCount} active in pipeline)`;
    document.getElementById("kpiPostedRevenue").textContent = formatMoney(postedRev);
    document.getElementById("kpiPostedOrders").textContent = `${postedOrders.length} settled`;

    document.getElementById("glTableBody").innerHTML = allRows
      .map((r) => {
        const isPosted = r.status === "Posted";
        const badge = isPosted
          ? `<span class="sn-badge sn-badge--hairline"><span class="status-dot status-dot--ink" aria-hidden="true"></span>Posted</span>`
          : `<span class="sn-badge sn-badge--solar">Pending</span>`;

        return `
          <tr class="${isPosted ? "" : "row-preview"}">
            <td class="code-strong">${escapeHtml(r.jeId)}</td>
            <td>${escapeHtml(r.orderId)}</td>
            <td>${escapeHtml(r.account)}</td>
            <td>${badge}</td>
            <td class="num">${r.debit ? formatMoney(r.debit) : `<span class="muted-cell">-</span>`}</td>
            <td class="num">${r.credit ? formatMoney(r.credit) : `<span class="muted-cell">-</span>`}</td>
          </tr>`;
      })
      .join("");
  }

  function exportLedgerCsv() {
    const header = ["journal_id", "order_id", "account", "status", "debit", "credit"];
    const lines = [header.join(",")].concat(
      state.journals.map((r) => [r.jeId, r.orderId, `"${r.account}"`, r.status, r.debit, r.credit].join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "erp_general_ledger.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setFeedback("CSV EXPORTED", `Downloaded ${state.journals.length} posted General Ledger journal lines.`);
  }

  function setQuantity(nextQty) {
    const clamped = Math.max(1, Math.min(100, Number(nextQty) || 1));
    state.selectedQty = clamped;
    saveState();
    renderSkuOptions();
    renderBomTable();
    renderStockList();
  }

  function clearFormErrors() {
    const errBox = document.getElementById("orderFormErrors");
    errBox.hidden = true;
    errBox.innerHTML = "";
    document.getElementById("customerInput").removeAttribute("aria-invalid");
    document.getElementById("qtyInput").removeAttribute("aria-invalid");
  }

  function render() {
    renderSkuOptions();
    renderBomTable();
    renderStockList();
    renderPipelineStepper();
    renderPipelineFilters();
    renderPipelineBoard();
    renderLedger();
    renderFeedback();
  }

  document.getElementById("skuSelect").addEventListener("change", (e) => {
    state.selectedSku = e.target.value;
    saveState();
    render();
  });

  document.getElementById("qtyInput").addEventListener("input", (e) => {
    const parsed = Number(e.target.value);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 100) {
      state.selectedQty = Math.round(parsed);
      saveState();
      renderSkuOptions();
      renderBomTable();
      renderStockList();
    }
  });

  document.getElementById("qtyDecBtn").addEventListener("click", () => {
    setQuantity(state.selectedQty - 1);
  });

  document.getElementById("qtyIncBtn").addEventListener("click", () => {
    setQuantity(state.selectedQty + 1);
  });

  document.querySelectorAll(".qty-disc").forEach((disc) => {
    disc.addEventListener("click", () => {
      setQuantity(Number(disc.getAttribute("data-qty")));
    });
  });

  document.getElementById("newOrderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    clearFormErrors();

    const customerEl = document.getElementById("customerInput");
    const qtyEl = document.getElementById("qtyInput");
    const customer = customerEl.value.trim();
    const rawQty = Number(qtyEl.value);
    const errors = [];

    if (!customer) {
      errors.push("Customer / Account name is required to dispatch a Sales Order.");
      customerEl.setAttribute("aria-invalid", "true");
    }
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 100) {
      errors.push("Order quantity must be a whole number between 1 and 100 units.");
      qtyEl.setAttribute("aria-invalid", "true");
    }

    if (errors.length > 0) {
      const errBox = document.getElementById("orderFormErrors");
      errBox.innerHTML = `<strong>Validation Required</strong>${errors.map((m) => `<span>${escapeHtml(m)}</span>`).join("")}`;
      errBox.hidden = false;
      errBox.focus();
      return;
    }

    state.selectedQty = rawQty;
    const newOrder = {
      id: `SO-${state.nextOrderNum++}`,
      customer,
      sku: state.selectedSku,
      qty: state.selectedQty,
      stage: "Order",
      reserved: false
    };
    state.orders.unshift(newOrder);
    activeStageFilter = "ALL";
    saveState();
    setFeedback("ORDER CREATED", `Dispatched ${newOrder.id} for ${customer} (${newOrder.qty} x ${newOrder.sku}) into Stage 01 Order.`);
    render();
  });

  document.getElementById("procureShortfallBtn").addEventListener("click", procureBomShortfalls);
  document.getElementById("exportLedgerCsvBtn").addEventListener("click", exportLedgerCsv);

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    activeStageFilter = "ALL";
    clearFormErrors();
    setFeedback("WORKSPACE RESET", "Restored default raw material inventory, 5-stage pipeline, and opening General Ledger entries.");
    render();
  });

  render();
})();
