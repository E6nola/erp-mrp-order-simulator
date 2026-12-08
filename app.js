(() => {
  const STORAGE_KEY = "erp_mrp_simulator_v1";
  const STAGES = ["Order", "BoM Check", "Production", "QC", "GL Posted"];

  const CATALOG = {
    "FG-DESK": {
      name: "Modular Ergonomic Workstation",
      salePrice: 1250,
      bom: [
        { code: "SA-FRAME", name: "Steel Lift Frame Assembly", level: 1, qtyPer: 1, cost: 240, children: [
          { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 6, cost: 22 },
          { code: "RM-MOTOR", name: "Dual Actuator Motor Kit", level: 2, qtyPer: 1, cost: 108 }
        ]},
        { code: "SA-TOP", name: "Laminated Acoustic Top", level: 1, qtyPer: 1, cost: 190, children: [
          { code: "RM-PLY", name: "Birch Core Panel", level: 2, qtyPer: 2, cost: 65 },
          { code: "RM-EDGE", name: "ABS Edge Banding Roll", level: 2, qtyPer: 2, cost: 30 }
        ]}
      ]
    },
    "FG-RACK": {
      name: "42U Enterprise Server Rack",
      salePrice: 2400,
      bom: [
        { code: "SA-CHASSIS", name: "Reinforced Rack Chassis", level: 1, qtyPer: 1, cost: 620, children: [
          { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 14, cost: 22 },
          { code: "RM-LOCK", name: "Biometric Latch Module", level: 2, qtyPer: 2, cost: 95 }
        ]},
        { code: "SA-PDU", name: "Smart Metered PDU Unit", level: 1, qtyPer: 2, cost: 230, children: [
          { code: "RM-CTRL", name: "IoT Power Telemetry Board", level: 2, qtyPer: 1, cost: 145 },
          { code: "RM-EDGE", name: "ABS Edge Banding Roll", level: 2, qtyPer: 1, cost: 30 }
        ]}
      ]
    },
    "FG-KIOSK": {
      name: "Self-Service Retail POS Kiosk",
      salePrice: 1780,
      bom: [
        { code: "SA-BODY", name: "Anodized Aluminum Enclosure", level: 1, qtyPer: 1, cost: 360, children: [
          { code: "RM-STEEL", name: "Cold-Rolled Steel Tube (m)", level: 2, qtyPer: 5, cost: 22 },
          { code: "RM-PLY", name: "Birch Core Panel", level: 2, qtyPer: 1, cost: 65 }
        ]},
        { code: "SA-TERM", name: "Touch & NFC Terminal Core", level: 1, qtyPer: 1, cost: 410, children: [
          { code: "RM-CTRL", name: "IoT Power Telemetry Board", level: 2, qtyPer: 2, cost: 145 },
          { code: "RM-LOCK", name: "Biometric Latch Module", level: 2, qtyPer: 1, cost: 95 }
        ]}
      ]
    }
  };

  const DEFAULT_STOCK = {
    "RM-STEEL": { name: "Cold-Rolled Steel Tube (m)", qty: 46, unitCost: 22 },
    "RM-MOTOR": { name: "Dual Actuator Motor Kit", qty: 7, unitCost: 108 },
    "RM-PLY": { name: "Birch Core Panel", qty: 14, unitCost: 65 },
    "RM-EDGE": { name: "ABS Edge Banding Roll", qty: 16, unitCost: 30 },
    "RM-LOCK": { name: "Biometric Latch Module", qty: 8, unitCost: 95 },
    "RM-CTRL": { name: "IoT Power Telemetry Board", qty: 9, unitCost: 145 }
  };

  const DEFAULT_ORDERS = [
    { id: "SO-2601", customer: "PT Mandiri Digital", sku: "FG-DESK", qty: 3, stage: "BoM Check", reserved: false },
    { id: "SO-2602", customer: "CV Karya Sentosa", sku: "FG-KIOSK", qty: 2, stage: "Production", reserved: true },
    { id: "SO-2603", customer: "Bank Artha Prima", sku: "FG-RACK", qty: 2, stage: "QC", reserved: true },
    { id: "SO-2604", customer: "Universitas Dinus Lab", sku: "FG-DESK", qty: 5, stage: "Order", reserved: false },
    { id: "SO-2605", customer: "PT Samudra Cloud", sku: "FG-RACK", qty: 1, stage: "GL Posted", reserved: true }
  ];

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
      if (!parsed || !parsed.stock || !Array.isArray(parsed.orders)) return defaultState();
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

  function advanceOrder(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    const idx = STAGES.indexOf(order.stage);
    if (idx === -1 || idx >= STAGES.length - 1) return;

    const nextStage = STAGES[idx + 1];

    // Moving from BoM Check -> Production requires reserving available raw stock
    if (order.stage === "BoM Check" && !order.reserved) {
      const { rawTotals, missing } = checkShortfallForOrder(order);
      if (missing.length > 0) {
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
    }

    saveState();
    render();
  }

  function procureBomShortfalls() {
    const { rawTotals } = computeBomRows(state.selectedSku, state.selectedQty);
    Object.entries(rawTotals).forEach(([code, gross]) => {
      const current = state.stock[code].qty;
      if (current < gross) {
        state.stock[code].qty = gross + 4;
      }
    });
    saveState();
    render();
  }

  function renderSkuOptions() {
    const select = document.getElementById("skuSelect");
    select.innerHTML = Object.entries(CATALOG)
      .map(([code, prod]) => `<option value="${code}">${code} &mdash; ${prod.name}</option>`)
      .join("");
    select.value = state.selectedSku;
    document.getElementById("qtyInput").value = state.selectedQty;
  }

  function renderBomTable() {
    const { rows, rawTotals } = computeBomRows(state.selectedSku, state.selectedQty);
    const { revenue, cogs } = getOrderCostAndPrice({ sku: state.selectedSku, qty: state.selectedQty });
    document.getElementById("quotePreview").textContent =
      `Estimated Sale: ${formatMoney(revenue)} \u00B7 Standard Material Cost: ${formatMoney(cogs)}`;

    const tbody = document.getElementById("bomTableBody");
    tbody.innerHTML = rows
      .map((r) => {
        const shortfallCell =
          r.level === 1
            ? "&mdash;"
            : r.shortfall > 0
            ? `<span class="shortfall-bad">-${r.shortfall}</span>`
            : `<span class="shortfall-ok">0 (OK)</span>`;
        return `
        <tr>
          <td>
            <span class="lvl-badge ${r.level === 2 ? "lvl-2" : ""}">L${r.level}</span>
            <strong>${r.code}</strong> ${r.name}
          </td>
          <td class="num">${r.qtyPer}</td>
          <td class="num">${r.gross}</td>
          <td class="num">${r.onHand}</td>
          <td class="num">${shortfallCell}</td>
          <td class="num">${formatMoney(r.cost)}</td>
        </tr>`;
      })
      .join("");

    // Update KPI shortfall summary across selected BOM
    let shortfallItems = 0;
    let shortfallCost = 0;
    Object.entries(rawTotals).forEach(([code, gross]) => {
      const avail = state.stock[code]?.qty ?? 0;
      if (gross > avail) {
        shortfallItems += 1;
        shortfallCost += (gross - avail) * state.stock[code].unitCost;
      }
    });
    document.getElementById("kpiShortfallCount").textContent = String(shortfallItems);
    document.getElementById("kpiShortfallCost").textContent = `${formatMoney(shortfallCost)} procurement needed`;
  }

  function renderStockList() {
    const wrap = document.getElementById("stockList");
    wrap.innerHTML = Object.entries(state.stock)
      .map(([code, item]) => `
        <div class="stock-item">
          <div>
            <strong>${code}</strong> &middot; ${item.name}
            <div style="font-size:0.75rem;color:#4A5D70;">Unit cost: ${formatMoney(item.unitCost)}</div>
          </div>
          <div class="stock-controls">
            <button type="button" class="btn btn-sm stock-adj" data-code="${code}" data-delta="-5">-5</button>
            <span class="stock-qty">${item.qty}</span>
            <button type="button" class="btn btn-sm stock-adj" data-code="${code}" data-delta="10">+10</button>
          </div>
        </div>
      `)
      .join("");

    wrap.querySelectorAll(".stock-adj").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-code");
        const delta = Number(btn.getAttribute("data-delta"));
        state.stock[code].qty = Math.max(0, state.stock[code].qty + delta);
        saveState();
        render();
      });
    });
  }

  function renderPipelineSvg() {
    const svg = document.getElementById("pipelineSvg");
    const counts = STAGES.map((st) => state.orders.filter((o) => o.stage === st).length);
    const boxes = STAGES.map((st, idx) => {
      const x = 12 + idx * 110;
      const fill = st === "GL Posted" ? "#E3F2EF" : "#FFFFFF";
      const stroke = st === "GL Posted" ? "#2A7B6F" : "#16587B";
      const arrow = idx < 4 ? `<path d="M${x + 98} 48h10" stroke="#94A3B8" stroke-width="2" />` : "";
      return `
        <g>
          <rect x="${x}" y="14" width="96" height="68" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
          <text x="${x + 48}" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="#12263A">${st}</text>
          <text x="${x + 48}" y="62" text-anchor="middle" font-size="18" font-weight="700" fill="${stroke}">${counts[idx]}</text>
          ${arrow}
        </g>`;
    }).join("");
    svg.innerHTML = boxes;
  }

  function renderPipelineBoard() {
    const board = document.getElementById("pipelineBoard");
    board.innerHTML = STAGES.map((stage) => {
      const stageOrders = state.orders.filter((o) => o.stage === stage);
      const cardsHtml = stageOrders.length
        ? stageOrders
            .map((order) => {
              const { revenue } = getOrderCostAndPrice(order);
              const isPosted = order.stage === "GL Posted";
              const isBomGate = order.stage === "BoM Check" && !order.reserved;
              const check = isBomGate ? checkShortfallForOrder(order) : { missing: [] };
              const blocked = isBomGate && check.missing.length > 0;
              const nextLabel =
                order.stage === "QC"
                  ? "Post to GL"
                  : isPosted
                  ? "Settled"
                  : `Advance \u2192 ${STAGES[STAGES.indexOf(order.stage) + 1]}`;

              return `
              <div class="order-card ${isPosted ? "posted" : ""}">
                <div class="order-card-top">
                  <span>${order.id}</span>
                  <span>${formatMoney(revenue)}</span>
                </div>
                <div class="order-card-meta">${order.customer}</div>
                <div class="order-card-meta">${order.qty} &times; ${order.sku}</div>
                ${blocked ? `<div class="order-alert">Shortfall: ${check.missing.map((m) => `${m.code} (-${m.needed})`).join(", ")}</div>` : ""}
                <button type="button" class="btn btn-sm ${isPosted ? "btn-secondary" : "btn-primary"} advance-btn" data-order-id="${order.id}" ${isPosted || blocked ? "disabled" : ""}>
                  ${nextLabel}
                </button>
              </div>`;
            })
            .join("")
        : `<div style="font-size:0.78rem;color:#4A5D70;padding:8px 0;">No orders in ${stage}</div>`;

      return `
        <div class="stage-col" data-stage="${stage}">
          <div class="stage-head">
            <span>${stage}</span>
            <span>${stageOrders.length}</span>
          </div>
          ${cardsHtml}
        </div>`;
    }).join("");

    board.querySelectorAll(".advance-btn").forEach((btn) => {
      btn.addEventListener("click", () => advanceOrder(btn.getAttribute("data-order-id")));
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
      previewBox.innerHTML =
        `<strong>Live Settlement Preview (${activeSettleCandidate.id} &middot; ${activeSettleCandidate.stage}):</strong> ` +
        `DR 1130 Accounts Receivable ${formatMoney(revenue)} / CR 4100 Revenue ${formatMoney(revenue)} &nbsp;|&nbsp; ` +
        `DR 5100 COGS ${formatMoney(cogs)} / CR 1210 Finished Goods ${formatMoney(cogs)}`;
    } else {
      previewBox.textContent = "All active orders have settled to the General Ledger.";
    }

    const allRows = [...previewRows, ...state.journals];
    const postedDebits = state.journals.reduce((s, r) => s + r.debit, 0);
    const postedCredits = state.journals.reduce((s, r) => s + r.credit, 0);

    document.getElementById("glIntegrityBadge").textContent =
      `Posted Trial Balance: ${formatMoney(postedDebits)} DR / ${formatMoney(postedCredits)} CR`;
    document.getElementById("kpiLedgerBalance").textContent =
      postedDebits === postedCredits ? "Balanced" : "Out of Balance";
    document.getElementById("kpiDebitCreditTotals").textContent =
      `DR ${formatMoney(postedDebits)} = CR ${formatMoney(postedCredits)}`;

    const postedOrders = state.orders.filter((o) => o.stage === "GL Posted");
    const postedRev = postedOrders.reduce((s, o) => s + getOrderCostAndPrice(o).revenue, 0);
    document.getElementById("kpiPostedRevenue").textContent = formatMoney(postedRev);
    document.getElementById("kpiPostedOrders").textContent = `${postedOrders.length} orders settled`;
    document.getElementById("kpiActiveOrders").textContent = String(state.orders.length);
    document.getElementById("kpiOrderSub").textContent = `${state.orders.length - postedOrders.length} in production pipeline`;

    document.getElementById("glTableBody").innerHTML = allRows
      .map(
        (r) => `
      <tr>
        <td style="font-family:ui-monospace,Consolas,monospace;font-weight:600;">${r.jeId}</td>
        <td>${r.orderId}</td>
        <td>${r.account}</td>
        <td><span class="status-pill ${r.status === "Posted" ? "status-posted" : "status-preview"}">${r.status}</span></td>
        <td class="num">${r.debit ? formatMoney(r.debit) : "&mdash;"}</td>
        <td class="num">${r.credit ? formatMoney(r.credit) : "&mdash;"}</td>
      </tr>`
      )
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
  }

  function render() {
    renderSkuOptions();
    renderBomTable();
    renderStockList();
    renderPipelineSvg();
    renderPipelineBoard();
    renderLedger();
  }

  document.getElementById("skuSelect").addEventListener("change", (e) => {
    state.selectedSku = e.target.value;
    saveState();
    render();
  });

  document.getElementById("qtyInput").addEventListener("input", (e) => {
    state.selectedQty = Math.max(1, Math.min(100, Number(e.target.value) || 1));
    saveState();
    renderBomTable();
  });

  document.getElementById("newOrderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const customer = document.getElementById("customerInput").value.trim() || "Custom Enterprise Buyer";
    const newOrder = {
      id: `SO-${state.nextOrderNum++}`,
      customer,
      sku: state.selectedSku,
      qty: state.selectedQty,
      stage: "Order",
      reserved: false
    };
    state.orders.unshift(newOrder);
    saveState();
    render();
  });

  document.getElementById("procureShortfallBtn").addEventListener("click", procureBomShortfalls);
  document.getElementById("exportLedgerCsvBtn").addEventListener("click", exportLedgerCsv);

  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    render();
  });

  render();
})();
