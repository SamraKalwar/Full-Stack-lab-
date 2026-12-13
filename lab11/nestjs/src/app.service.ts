import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Product } from './products/entities/product.entity';
import { Customer } from './customers/entities/customer.entity';
import { Order } from './orders/entities/order.entity';

@Injectable()
export class AppService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {}

  getApiInfo() {
    return {
      message: 'NestJS E-Commerce Store REST API (Database Edition)',
      architecture: 'Complete NestJS Request Lifecycle Pipeline + TypeORM Relational Database',
      databaseDriver: this.dataSource.options.type,
      requestFlowSequence: [
        '1. Client Request',
        '2. LoggerMiddleware (Global NestMiddleware)',
        '3. ApiKeyGuard (CanActivate authorization)',
        '4. LoggingInterceptor [Pre-Handler]',
        '5. Pipes (ValidationPipe for DTOs & ParseIntPipe for ID params)',
        '6. Controller routing & handler invocation',
        '7. Service business logic & TypeORM Repository / Transactions',
        '8. TransformInterceptor [Post-Handler] (envelope wrapping)',
        '9. LoggingInterceptor [Post-Handler] (execution duration)',
        '10. HttpExceptionFilter (catches and formats errors uniformly)',
        '11. Client Response',
      ],
      endpoints: {
        products: '/products',
        customers: '/customers',
        orders: '/orders',
        summary: '/summary',
        health: '/health',
      },
    };
  }

  async getHealth() {
    let dbStatus = 'disconnected';
    try {
      await this.dataSource.query('SELECT 1');
      dbStatus = 'connected';
    } catch {
      dbStatus = 'error';
    }
    return {
      status: dbStatus === 'connected' ? 'ok' : 'degraded',
      framework: 'NestJS',
      orm: 'TypeORM',
      driver: this.dataSource.options.type,
      database: dbStatus,
    };
  }

  async getSummary() {
    const [totalProducts, totalCustomers, totalOrders] = await Promise.all([
      this.productRepo.count(),
      this.customerRepo.count(),
      this.orderRepo.count(),
    ]);

    const revenueRow = await this.orderRepo
      .createQueryBuilder('ord')
      .select('COALESCE(SUM(ord.totalAmount), 0)', 'totalRevenue')
      .where('ord.status != :cancelled', { cancelled: 'cancelled' })
      .getRawOne();

    return {
      totalProducts,
      totalCustomers,
      totalOrders,
      totalRevenue: Number(revenueRow?.totalRevenue || 0),
    };
  }
}
