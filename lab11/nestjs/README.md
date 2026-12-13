# NestJS E-Commerce Store (Database Implementation)

**Course:** CS-301L Full Stack Web Development Lab  
**Student Roll No:** 241942  
**Database Integration:** TypeORM with SQLite (default) & PostgreSQL support  

---

## 🚀 Setup & Database Commands

Run the following commands in order inside `nestjs-ecommerce`:

```bash
npm install
npm run setup:env
npm run db:check
npm run db:migrate
npm run db:seed
npm run start:dev
```

---

## 🗄️ Relational Database Schema

1. **`products`** (`id`, `name`, `category`, `price`, `stock`, `createdAt`, `updatedAt`)
2. **`customers`** (`id`, `name`, `email` [UNIQUE], `phone`, `city`, `createdAt`, `updatedAt`)
3. **`orders`** (`id`, `customerId` [FK -> customers.id], `totalAmount`, `status`, `createdAt`, `updatedAt`)
4. **`order_items`** (`id`, `orderId` [FK -> orders.id], `productId` [FK -> products.id], `productName`, `quantity`, `unitPrice`)

### Transactional Safety
- **Order Creation (`POST /orders`)** runs inside a `DataSource.transaction`, atomically verifying customer existence, checking stock, decrementing product inventory, and inserting `orders` + `order_items` rows.
- **Order Cancellation (`PATCH /orders/:id` with `{ "status": "cancelled" }` or `PATCH /orders/:id/cancel`)** runs inside a transaction to atomically restore product stock.

---

## 🔄 Switching to PostgreSQL

In `.env`, update:
```env
DB_TYPE=postgres
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=ecommerce_db
```
Then run:
```bash
npm run db:check
npm run db:migrate
npm run db:seed
npm run start:dev
```
