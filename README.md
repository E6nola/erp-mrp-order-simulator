# Custom Order ERP & MRP Production-to-Ledger Simulator

![erp-mrp-order-simulator preview](assets/preview.png)


Live Demo: https://e6nola.github.io/erp-mrp-order-simulator/

## Overview

An end-to-end **Enterprise Resource Planning (ERP) & Material Requirements Planning (MRP-II)** simulator connecting multi-level Bill of Materials (BoM) explosions, warehouse stock shortfall checks, a 5-stage production workflow, and real-time double-entry General Ledger (GL) accounting.

## Trace a stock shortage

1. Select `FG-DESK` and set the order quantity to 1. Note the gross requirement and available stock for one raw material.
2. Raise the quantity until the requirement exceeds stock. Check that the shortfall equals the requirement minus the available quantity.
3. Choose **Create Sales Order** and try the BoM check. Use **Procure Shortfall Stock** to clear the shortage, then advance the order through production and QC.
4. Open **Export GL CSV** after posting. For the same order, compare total debits with total credits. They should balance.

## Key Features

- **Multi-Level BoM Explosion Calculator**: Breaks down Level 0 Finished Goods (`FG-DESK`, `FG-RACK`, `FG-KIOSK`) into Level 1 Subassemblies and Level 2 Raw Materials to compute gross requirements vs. on-hand stock and net shortfalls.
- **Material Buffer Allocation & Warehouse Ledger**: Visualizes ready surplus, BoM-allocated units, and target deficits in a proportional buffer bar alongside live per-SKU inventory adjustments and one-click shortfall procurement.
- **Custom Order Cost & Lead Time Simulator**: Calculates standard material COGS, gross margin, procurement-adjusted lead time, and stock gate readiness before dispatching new orders.
- **5-Stage Order Workflow Pipeline**: Filter and advance custom orders across `Order -> BoM Check -> Production -> QC -> GL Posted`, enforcing stock reservation at the BoM Check gate and one-click BoM inspection per order.
- **Real-Time Double-Entry General Ledger**: Automatically posts balanced Debit/Credit journal entries (`1130 Accounts Receivable`, `4100 Custom Order Revenue`, `5100 Cost of Goods Sold`, `1210 Finished Goods Inventory`) upon settlement and previews pending entries live.
- **Persistent Workspace & GL Export**: Persists orders, stock levels, and posted journals in `localStorage` with a **Reset Data** control and CSV General Ledger export.

## Information Systems Context

Modern manufacturing ERPs integrate **Production Planning (PP)**, **Materials Management (MM)**, and **Financial Accounting (FI)** through automated account determination. This simulator demonstrates how physical inventory movements and order milestones trigger auditable, balanced double-entry ledger postings.

## Author

**Muhammad Sultan Hafidz Herawan**
S1 Sistem Informasi, Fakultas Teknologi Cerdas (FTC), Universitas Dian Nuswantoro (UDINUS)
