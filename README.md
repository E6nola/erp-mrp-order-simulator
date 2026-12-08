# Custom Order ERP & MRP Production-to-Ledger Simulator

Live Demo: https://e6nola.github.io/erp-mrp-order-simulator/

## Overview

An end-to-end **Enterprise Resource Planning (ERP) & Material Requirements Planning (MRP-II)** simulator connecting multi-level Bill of Materials (BoM) explosions, warehouse stock shortfall checks, a 5-stage production workflow, and real-time double-entry General Ledger (GL) accounting.

## Key Features

- **Multi-Level BoM Explosion Calculator**: Breaks down Level 0 Finished Goods (`FG-DESK`, `FG-RACK`, `FG-KIOSK`) into Level 1 Subassemblies and Level 2 Raw Materials to compute gross requirements vs. on-hand stock and net shortfalls.
- **Interactive Warehouse Stock & Procurement**: Adjust raw material quantities or trigger one-click shortfall procurement to unblock orders awaiting material verification.
- **5-Stage Order Workflow Pipeline**: Track and advance custom orders through `Order -> BoM Check -> Production -> QC -> GL Posted`, enforcing stock reservation at the BoM Check gate.
- **Real-Time Double-Entry General Ledger**: Automatically posts balanced Debit/Credit journal entries (`1130 Accounts Receivable`, `4100 Custom Order Revenue`, `5100 Cost of Goods Sold`, `1210 Finished Goods Inventory`) upon settlement and previews pending entries live.
- **Persistent Workspace & GL Export**: Persists orders, stock levels, and posted journals in `localStorage` with a **Reset Demo** control and CSV General Ledger export.

## Information Systems Context

Modern manufacturing ERPs integrate **Production Planning (PP)**, **Materials Management (MM)**, and **Financial Accounting (FI)** through automated account determination. This simulator demonstrates how physical inventory movements and order milestones trigger auditable, balanced double-entry ledger postings.

## Author

**Muhammad Sultan Hafidz Herawan (E6nola)**
