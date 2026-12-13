import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { Customer } from '../customers/entities/customer.entity';
import { CreateOrderDto } from './dto/create-order.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<Order[]> {
    return this.orderRepo.find({
      relations: ['items'],
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id },
      relations: ['items'],
    });
    if (!order) {
      throw new NotFoundException(`Order with ID ${id} not found`);
    }
    return order;
  }

  async create(dto: CreateOrderDto): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const customer = await manager.findOne(Customer, { where: { id: dto.customerId } });
      if (!customer) {
        throw new BadRequestException(`Customer with ID ${dto.customerId} does not exist`);
      }

      let totalAmount = 0;
      const orderItems: OrderItem[] = [];

      for (const item of dto.items) {
        const prod = await manager.findOne(Product, { where: { id: item.productId } });
        if (!prod) {
          throw new BadRequestException(`Product with ID ${item.productId} does not exist`);
        }

        const qty = item.quantity || 1;
        if (prod.stock < qty) {
          throw new BadRequestException(
            `Insufficient stock for product '${prod.name}'. In stock: ${prod.stock}`,
          );
        }

        prod.stock -= qty;
        await manager.save(Product, prod);

        totalAmount += prod.price * qty;

        const orderItem = manager.create(OrderItem, {
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitPrice: prod.price,
        });
        orderItems.push(orderItem);
      }

      const order = manager.create(Order, {
        customerId: dto.customerId,
        items: orderItems,
        totalAmount,
        status: 'confirmed',
      });

      return manager.save(Order, order);
    });
  }

  async updateStatus(id: number, status: string): Promise<Order> {
    if (status === 'cancelled') {
      return this.cancelOrder(id);
    }

    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        relations: ['items'],
      });
      if (!order) {
        throw new NotFoundException(`Order with ID ${id} not found`);
      }

      if (order.status === 'cancelled') {
        throw new BadRequestException(`Cannot transition a cancelled order to '${status}'`);
      }

      order.status = status;
      return manager.save(Order, order);
    });
  }

  async cancelOrder(id: number): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        relations: ['items'],
      });
      if (!order) {
        throw new NotFoundException(`Order with ID ${id} not found`);
      }

      if (order.status !== 'cancelled') {
        for (const item of order.items) {
          const prod = await manager.findOne(Product, { where: { id: item.productId } });
          if (prod) {
            prod.stock += item.quantity;
            await manager.save(Product, prod);
          }
        }
      }

      order.status = 'cancelled';
      return manager.save(Order, order);
    });
  }
}
