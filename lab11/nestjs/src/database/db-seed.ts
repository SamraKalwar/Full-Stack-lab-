import * as fs from 'fs';
import * as path from 'path';
import { AppDataSource } from './data-source';
import { Product } from '../products/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';

async function seedDatabase() {
  const options = AppDataSource.options;
  if (options.type === 'sqlite' && typeof options.database === 'string') {
    fs.mkdirSync(path.dirname(options.database), { recursive: true });
  }

  console.log(`[db:seed] Connecting to ${options.type.toUpperCase()} database...`);
  try {
    await AppDataSource.initialize();

    const productRepo = AppDataSource.getRepository(Product);
    const customerRepo = AppDataSource.getRepository(Customer);
    const orderRepo = AppDataSource.getRepository(Order);

    const existingProducts = await productRepo.count();
    const existingCustomers = await customerRepo.count();
    const existingOrders = await orderRepo.count();

    if (existingProducts > 0 || existingCustomers > 0 || existingOrders > 0) {
      console.log(
        `[db:seed] Database already seeded (products=${existingProducts}, customers=${existingCustomers}, orders=${existingOrders}). Skipping.`,
      );
      await AppDataSource.destroy();
      process.exit(0);
    }

    console.log('[db:seed] Inserting initial products...');
    const products = await productRepo.save([
      productRepo.create({
        name: 'Wireless Mouse',
        category: 'Electronics',
        price: 1500,
        stock: 25,
      }),
      productRepo.create({
        name: 'Mechanical Keyboard',
        category: 'Electronics',
        price: 4500,
        stock: 10,
      }),
      productRepo.create({
        name: 'USB-C Cable',
        category: 'Accessories',
        price: 600,
        stock: 50,
      }),
    ]);

    console.log('[db:seed] Inserting initial customers...');
    const customers = await customerRepo.save([
      customerRepo.create({
        name: 'Ahmed Ali',
        email: 'ahmed@gmail.com',
        phone: '0300-1112233',
        city: 'Lahore',
      }),
      customerRepo.create({
        name: 'Sara Khan',
        email: 'sara@gmail.com',
        phone: '0321-4445566',
        city: 'Islamabad',
      }),
    ]);

    console.log('[db:seed] Inserting sample delivered order...');
    const orderItem = new OrderItem();
    orderItem.productId = products[0].id;
    orderItem.productName = products[0].name;
    orderItem.quantity = 2;
    orderItem.unitPrice = products[0].price;

    const sampleOrder = orderRepo.create({
      customerId: customers[0].id,
      items: [orderItem],
      totalAmount: products[0].price * 2,
      status: 'delivered',
    });
    await orderRepo.save(sampleOrder);

    console.log(
      `[db:seed] Seeded ${products.length} products, ${customers.length} customers, and 1 order successfully.`,
    );
    await AppDataSource.destroy();
    process.exit(0);
  } catch (err: any) {
    console.error('[db:seed] Seeding failed:', err.message || err);
    process.exit(1);
  }
}

seedDatabase();
