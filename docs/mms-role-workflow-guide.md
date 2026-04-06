# Material Management System — Complete Role & Workflow Guide

---

## Role Map for a Startup

Based on the system's three access levels (`admin`, `manager`, `staff`), here's how they map to real startup job titles:

| System Role | Startup Job Title(s) | Primary Concern |
|---|---|---|
| `admin` | IT Admin, Operations Director, CEO | Full system control, user management, audit |
| `manager` | Store Manager, Procurement Officer, Warehouse Manager, Finance Lead | Day-to-day operations, approvals |
| `staff` | Department User, Requisitioner, Storekeeper, Production Staff | Consuming stock, viewing inventory |

---

## Role-by-Role Breakdown

---

### 1. Admin (Operations Director / IT Admin)

**Responsibilities:** Owns the entire system. Sets up the data foundation that all other roles depend on.

**Modules used:** All modules

**Daily workflow:**

1. **System setup (one-time):** Creates Warehouses → creates Categories → creates Suppliers → creates Materials (assigning each to a category, supplier, and warehouse) → creates user accounts and assigns roles
2. **Ongoing:** Reviews the Audit Log to monitor all user actions; manages user access; deactivates users who leave the company
3. **Oversight:** Approves or rejects Purchase Orders when no Manager is available; can override any record

**Triggers:**
- Creating a Material sets the `minimum_stock` threshold → this immediately makes it eligible for low-stock alerts on the Dashboard
- Creating a User with `manager` role unlocks that person's ability to approve POs

**Edge cases handled by Admin:**
- If a staff member records an incorrect transaction → Admin reviews Audit Log, identifies the bad entry, creates a corrective `return` transaction to restore correct quantity
- If a material is discontinued → Admin soft-deletes it (`is_active = false`), it disappears from lists but historical transactions are preserved

---

### 2. Manager (Store Manager / Procurement Officer)

**Responsibilities:** The operational hub. Manages inventory movement, raises and approves purchase orders, monitors stock health.

**Modules used:** Dashboard, Materials, Suppliers, Transactions, Purchase Orders, Warehouses, Categories

**Daily workflow:**

**Morning:**
1. Opens **Dashboard** → checks `low_stock_count`, reviews the Low Stock Alerts panel — any material where `quantity ≤ minimum_stock` appears here
2. For each low-stock item, decides: raise a Purchase Order or do an internal transfer from another warehouse

**During the day:**
3. **Raising a PO:** Goes to Purchase Orders → clicks Add → selects Supplier → adds line items (materials + quantities + unit prices) → submits (status = `pending`). For materials with a **purchase unit** configured (e.g. 1 box = 50 pcs), a live *Stock Impact* hint shows the base-unit change per line item as quantities are entered.
4. **Approving a PO:** Receives notification/sees pending POs → reviews → clicks Approve
  - PO status changes: `pending` → `approved`
  - No stock movement happens on approval; approval only authorizes receiving
5. **After goods arrive physically:** Clicks Receive on the approved PO → a **per-item receive dialog** opens. For materials with purchase unit conversion, the dialog shows a *Stock Impact* column (e.g. "2 box × 50 = 100 pcs") and a running *New Total* before confirmation. Clicking *Mark as Received* triggers conversion, updates stock, and creates `purchase` transaction records for received quantities.
6. **Issuing stock to departments:** Goes to Transactions → creates an `issue` transaction → selects material, quantity, destination
7. **Setting up purchase unit conversion (one-time per material):** Goes to Materials → edits a material → in the *Purchase Unit Conversion* panel, sets **Purchase Unit** (e.g. `box`) and **Conversion Factor** (e.g. `50`). All future POs for that material auto-inherit this factor.

**Interacts with:**
- `staff` who request materials (staff create issue transactions themselves)
- `admin` who reviews their audit trail
- Suppliers (external) linked via the Suppliers module

**Triggers:**
- Receiving a PO (full or partial) → automatically creates Transaction records (type: `purchase`) for received line items → stock quantities update
- Creating an `issue` transaction → quantity decreases → may trigger low-stock alert on Dashboard

---

### 3. Staff (Department User / Storekeeper / Production Worker)

**Responsibilities:** Consumes inventory. Records actual material usage. Cannot approve, cannot delete, cannot manage master data.

**Modules used:** Dashboard (read-only), Materials (read-only), Transactions (create only)

**Daily workflow:**

1. Needs materials for production/work → goes to **Materials** → searches for the item → checks available quantity and warehouse location
2. Goes to **Transactions** → clicks Add → selects transaction type:
   - `issue` — taking stock out for use
   - `return` — returning unused material back to stock
   - `transfer` — moving material between warehouses (requires both `from_warehouse_id` and `to_warehouse_id`)
3. Fills in quantity, optional reference number, optional notes → submits
4. System validates: if `issue` or `transfer` requested quantity > available stock → **blocked with error** "Insufficient stock"
5. If valid: previous quantity and new quantity are both recorded on the transaction (full audit trail)

**Cannot do:**
- Create/edit/delete Materials, Categories, Suppliers, Warehouses
- Create or approve Purchase Orders
- View Audit Log
- Manage users

---

## End-to-End Workflows

---

### Workflow 1: Material Request → Purchase → Goods Receipt

```
[Staff / Manager notices low stock]
        │
        ▼
Dashboard → Low Stock Alerts panel shows items where quantity ≤ minimum_stock
        │
        ▼
[Manager] Purchase Orders → Create New PO
  - Select Supplier
  - Add line items: Material A (qty: 100, unit price: $5)
  - Add line items: Material B (qty: 50, unit price: $12)
  - Submit → PO status: PENDING, auto-generated ref: PO-2026-0001
        │
        ▼
[Manager] Reviews PO → clicks Approve
  PO status: PENDING → APPROVED
  No stock change yet
        │
        ▼
[Physical goods arrive at warehouse]
[Manager] clicks Receive
  ┌─ System runs atomic DB transaction per received line ──────────────┐
  │  For each received PO line item:                                   │
  │    1. Resolve base qty (apply purchase unit conversion if present) │
  │    2. Lock stock row(s) in the target warehouse                    │
  │    3. prev_qty = current warehouse stock quantity                  │
  │    4. new_qty  = prev_qty + base_qty                               │
  │    5. UPDATE/CREATE stock record                                   │
  │    6. CREATE Transaction { type:'purchase', previous_quantity, new_quantity } │
  │    7. UPDATE PO item received_quantity                             │
  └─────────────────────────────────────────────────────────────────────┘
  PO status transitions based on receipts:
  APPROVED → PARTIAL (if some qty remains) or RECEIVED (if complete)
        │
        ▼
[Audit Log] Records: APPROVE action + UPDATE actions on materials
```

---

### Workflow 2: Stock Issue to Department

```
[Staff member needs 10 units of Material A for production]
        │
        ▼
Transactions → Create → type: 'issue'
  - material_id: Material A
  - quantity: 10
  - notes: "Used in production batch #42"
        │
        ▼
[System validates]
  stock quantity in selected source warehouse (50) >= requested (10)? YES → proceed
  stock quantity in selected source warehouse (50) >= requested (60)? NO  → ERROR: "Insufficient stock"
        │
        ▼
[If valid] DB transaction:
  prev_qty = 50
  new_qty  = 50 - 10 = 40
  UPDATE stock record in source warehouse
  CREATE Transaction { type:'issue', previous_quantity:50, new_quantity:40 }
        │
        ▼
[Dashboard] low_stock_count recalculates on next load
  If new_qty (40) ≤ minimum_stock (45) → item now appears in Low Stock Alerts
```

---

### Workflow 3: Stock Transfer Between Warehouses

```
[Manager notices Warehouse A has surplus, Warehouse B is short]
        │
        ▼
Transactions → Create → type: 'transfer'
  - material_id: Material A
  - from_warehouse_id: Warehouse A
  - to_warehouse_id: Warehouse B
  - quantity: 20
        │
        ▼
[System]
  1. Validates quantity available in `from_warehouse_id` stock context
  2. Deducts quantity from source warehouse stock record
  3. Adds quantity to destination warehouse stock record (creates record if missing)
  4. Creates Transaction record with both warehouse IDs stored
        │
        ▼
[Audit Log] Records the transfer with full before/after snapshot
```

---

### Workflow 4: Purchase Order Rejection / Cancellation

```
PO submitted by Manager A
        │
        ▼
[Admin or Senior Manager] reviews → decides to reject (wrong supplier, over budget)
  Clicks Reject → PO status: PENDING → REJECTED
  No stock changes occur (stock only changes on Receive)
        │
── OR ──
Manager changes mind before approval
  Clicks Cancel → PO status: PENDING → CANCELLED
        │
        ▼
[Audit Log] Records REJECT/CANCEL action with actor's user ID
```

---

### Workflow 5: Purchase in Bulk Units (Purchase Unit Conversion)

When a material is purchased in bulk units (e.g. boxes, cases, pallets) but tracked in base units (e.g. pcs), configure the material once and let the system handle all conversions automatically.

**Setup (Admin/Manager):**
```
Materials → Edit Material → Stock & Pricing → Purchase Unit Conversion panel
  - Purchase Unit:  box
  - Conversion Factor: 50  →  means "1 box = 50 pcs"
```

**Creating a PO with converted material:**
```
[Purchasing Manager creates PO]
Purchase Orders → New Order
  Add line: Stainless Bolts M8 × 2 (qty entered in boxes)
    System shows hint: "📦 Ordering in box • 1 box = 50 pcs"
    System shows live: "⇒ 100 pcs added to stock"
```

**Receiving the PO:**
```
[Goods arrive] Manager clicks "Mark as Received"
  Receive dialog shows per-item table:
  ┌─────────────────────┬─────────────┬──────────────┬─────────────┬───────────┐
  │ Material            │ Current     │ Receive qty  │ Stock Impact│ New Total │
  ├─────────────────────┼─────────────┼──────────────┼─────────────┼───────────┤
  │ Stainless Bolts M8  │ 250 pcs     │ 2 box        │ +100 pcs    │ 350       │
  └─────────────────────┴─────────────┴──────────────┴─────────────┴───────────┘

[Manager confirms] → System computes:
  baseUnitQty = 2 boxes × 50 pcs/box = 100 pcs
  newQty = 250 + 100 = 350 pcs

[Audit Transaction created]
  type: 'purchase'
  quantity: 100  ← base units
  notes: "Stock received from PO-2026-0001 (2 box × 50 = 100 pcs)"
```

**Legacy materials (no purchase unit):** receive qty = base unit qty (no conversion). Fully backward-compatible.

---

### Workflow 6: Audit Tracking Process

```
{
  user_id:     who did it
  action:      CREATE | UPDATE | DELETE | APPROVE | REJECT | CANCEL | LOGIN
  entity_type: 'material' | 'purchase_order' | 'transaction' | 'user' | ...
  entity_id:   the specific record affected
  old_values:  snapshot of the record BEFORE the change
  new_values:  snapshot of the record AFTER the change
  ip_address:  request IP
  created_at:  timestamp
}
```

**Admin uses the Audit Log to:**
- Investigate a discrepancy: filter by `entity_type = material` + date range → see every quantity change
- Detect unauthorized actions: filter by `user_id` → see all actions by a specific person
- Reconstruct events: old_values/new_values show exactly what changed and when

---

## Edge Cases

| Scenario | What the System Does |
|---|---|
| Staff tries to issue more than available stock | Blocked immediately: "Insufficient stock. Available: X" |
| Two users approve/issue same material simultaneously | Row-level `SELECT FOR UPDATE` lock prevents race condition — second user gets accurate remaining quantity |
| PO received for material with purchase unit conversion | System multiplies received qty × conversion factor before adding to stock. Audit transaction note records the full calculation (e.g. "2 box × 50 = 100 pcs") |
| PO approved but goods arrive short (partial delivery) | Manager records actual received quantities; PO moves to `partial` and can be received again later until fully `received` |
| Wrong quantity entered in a transaction | Cannot edit transactions. Manager creates a corrective `return` transaction. Both records visible in audit trail
| Manager accidentally approves wrong PO | Approval alone does not move stock. If items were already received incorrectly, create offsetting `return` transactions to correct inventory |
| Supplier is deleted | Soft-delete only (`is_active = false`) — all POs linked to that supplier remain intact in history |
| Material deleted | Soft-delete only — all historical transactions for that material are preserved |

---

## Module Dependency Map

```
Users ──────────────────────────────────┐
  └─ creates ──▶ Warehouses             │
  └─ creates ──▶ Categories             │ All actions
  └─ creates ──▶ Suppliers              │ write to
  └─ creates ──▶ Materials ─────────────┤ Audit Log
                   │                    │
                   ├──▶ Transactions ───┤
                   │      (stock moves) │
                   └──▶ PurchaseOrders ─┘
                            │
                            └──▶ Transactions (auto-created on Receive)
                                      │
                                      └──▶ Dashboard (reads aggregated data)
```

---

## Summary: Who Needs What, When

| Moment | Actor | Action | Module |
|---|---|---|---|
| System setup | Admin | Create warehouses, categories, suppliers, materials, users | All master data modules |
| Daily check | Manager | Review low stock, pending POs | Dashboard, Purchase Orders |
| Stock replenishment | Manager | Create → Approve → Receive PO | Purchase Orders |
| Material consumption | Staff | Create issue/return transaction | Transactions |
| Internal stock move | Staff/Manager | Create transfer transaction | Transactions |
| Exception investigation | Admin | Filter audit log | Audit Log |
| User offboarding | Admin | Deactivate user account | Users |
