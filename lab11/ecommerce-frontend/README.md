# ShopFlow E-Commerce Frontend (Components & State Management)

Built with **React 18**, **TypeScript**, and **Vite**, connected to the **NestJS + TypeORM** E-Commerce backend (`../nestjs-ecommerce`).

## 🧩 Architecture: Components & State Management

### 1. Centralized State Management (`src/state/`)
- **`storeReducer.ts`** — Pure Redux-style reducer managing:
  - `products`, `customers`, `orders`, `summary` (hydrated from NestJS REST API)
  - `cart` (`ADD_TO_CART`, `UPDATE_CART_QTY`, `REMOVE_FROM_CART`, `CLEAR_CART`)
  - `selectedCategory`, `searchQuery`, `selectedCustomerId`, `activeTab`, `apiKey`, `toast`
- **`StoreContext.tsx`** — React Context Provider (`StoreProvider` + `useStore()` hook) wrapping async API actions (`refreshAll`, `placeOrder`, `changeOrderStatus`, `createProduct`, `restockProduct`, `deleteProduct`, `registerCustomer`) and memoized selectors (`filteredProducts`, `categories`, `cartTotal`, `cartItemCount`).

### 2. Modular UI Components (`src/components/`)
- `Navbar.tsx` — Navigation tabs, DB connection pill, cart item counter, sync action
- `SummaryCards.tsx` — Live store KPI cards (`Total Products`, `Customers`, `Orders`, `Net Revenue`)
- `ProductFilterBar.tsx` — Live search bar and category filter pills
- `ProductCard.tsx` & `ProductList.tsx` — Product cards with stock status badges and cart sync
- `CartDrawer.tsx` — Customer selection, quantity controls, subtotal, and checkout (`POST /orders`)
- `OrdersTable.tsx` — Order lifecycle table (`Ship`, `Deliver`, `Cancel & Restock`)
- `AdminPanel.tsx` — Product creation/restock/delete, customer registration, and `ApiKeyGuard` tester
- `ToastBanner.tsx` — Global status and error notification banner

## 🚀 Running Locally

1. Start the NestJS + TypeORM backend (`http://localhost:3003`):
   ```bash
   cd ../nestjs-ecommerce
   npm run start:dev
   ```
2. Start the React frontend (`http://localhost:5173`):
   ```bash
   cd ../ecommerce-frontend
   npm install
   npm run dev
   ```
3. Run build & state management tests:
   ```bash
   npm run build
   npm test
   ```
