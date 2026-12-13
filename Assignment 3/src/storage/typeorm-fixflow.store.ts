import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import {
  ACTIVE_REQUEST_STATUSES,
  RequestStatus,
  TECHNICIAN_WORKLOAD_STATUSES,
} from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { CategoryEntity } from '../database/entities/category.entity';
import { FeedbackEntity } from '../database/entities/feedback.entity';
import { ServiceRequestEntity } from '../database/entities/service-request.entity';
import { StatusHistoryEntity } from '../database/entities/status-history.entity';
import { UserEntity } from '../database/entities/user.entity';
import {
  CategoryRecord,
  CreateCategoryInput,
  CreateFeedbackInput,
  CreateHistoryInput,
  CreateRequestInput,
  CreateUserInput,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
  UpdateCategoryInput,
  UpdateRequestInput,
  UserRecord,
} from './fixflow-store.interface';

@Injectable()
export class TypeOrmFixFlowStore implements FixFlowStore {
  private txQueue: Promise<void> = Promise.resolve();
  private readonly isTransactional: boolean;
  private readonly manager: EntityManager;

  constructor(private readonly dataSource: DataSource, txManager?: EntityManager) {
    if (txManager) {
      this.manager = txManager;
      this.isTransactional = true;
    } else {
      this.manager = dataSource.manager;
      this.isTransactional = false;
    }
  }

  async withTransaction<T>(work: (tx: FixFlowStore) => T | Promise<T>): Promise<T> {
    if (this.isTransactional) {
      return work(this);
    }

    let releaseLock!: () => void;
    const prevLock = this.txQueue;
    this.txQueue = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    await prevLock;
    try {
      return await this.dataSource.transaction(async (em) => {
        const txStore = new TypeOrmFixFlowStore(this.dataSource, em);
        return work(txStore);
      });
    } finally {
      releaseLock();
    }
  }

  async reset(): Promise<void> {
    const dbType = this.dataSource.options.type;
    if (dbType === 'postgres') {
      await this.manager.query(
        'TRUNCATE TABLE feedbacks, status_history, service_requests, user_supported_categories, users, categories RESTART IDENTITY CASCADE',
      );
      return;
    }

    // SQLite reset: clear tables in dependency order and reset autoincrement sequences
    await this.manager.query('PRAGMA foreign_keys = OFF');
    try {
      await this.manager.query('DELETE FROM feedbacks');
      await this.manager.query('DELETE FROM status_history');
      await this.manager.query('DELETE FROM service_requests');
      await this.manager.query('DELETE FROM user_supported_categories');
      await this.manager.query('DELETE FROM users');
      await this.manager.query('DELETE FROM categories');
      await this.manager.query(
        "DELETE FROM sqlite_sequence WHERE name IN ('feedbacks','status_history','service_requests','users','categories')",
      );
    } finally {
      await this.manager.query('PRAGMA foreign_keys = ON');
    }
  }

  // Users
  async findUserById(id: number): Promise<UserRecord | null> {
    const entity = await this.manager.findOne(UserEntity, {
      where: { id },
      relations: ['supportedCategories'],
    });
    return entity ? this.toUserRecord(entity) : null;
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | null> {
    const entity = await this.manager
      .getRepository(UserEntity)
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.supportedCategories', 'cat')
      .where('LOWER(u.email) = LOWER(:email)', { email: normalizedEmail })
      .getOne();
    return entity ? this.toUserRecord(entity) : null;
  }

  async listUsersByRole(role: Role): Promise<UserRecord[]> {
    const entities = await this.manager.find(UserEntity, {
      where: { role },
      relations: ['supportedCategories'],
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toUserRecord(e));
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const catIds = input.supportedCategoryIds ?? [];
    const supportedCategories =
      catIds.length > 0
        ? await this.manager.find(CategoryEntity, { where: { id: In(catIds) } })
        : [];

    const entity = this.manager.create(UserEntity, {
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      supportedCategories,
      createdAt: new Date(),
    });
    const saved = await this.manager.save(UserEntity, entity);
    return this.toUserRecord(saved);
  }

  // Categories
  async findCategoryById(id: number): Promise<CategoryRecord | null> {
    const entity = await this.manager.findOne(CategoryEntity, { where: { id } });
    return entity ? this.toCategoryRecord(entity) : null;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | null> {
    const normalized = name.trim();
    const entity = await this.manager
      .getRepository(CategoryEntity)
      .createQueryBuilder('c')
      .where('LOWER(TRIM(c.name)) = LOWER(:name)', { name: normalized })
      .getOne();
    return entity ? this.toCategoryRecord(entity) : null;
  }

  async listCategories(activeOnly = false): Promise<CategoryRecord[]> {
    const where = activeOnly ? { active: true } : {};
    const entities = await this.manager.find(CategoryEntity, {
      where,
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toCategoryRecord(e));
  }

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    const now = new Date();
    const entity = this.manager.create(CategoryEntity, {
      name: input.name,
      description: input.description,
      active: input.active,
      createdAt: now,
      updatedAt: now,
    });
    const saved = await this.manager.save(CategoryEntity, entity);
    return this.toCategoryRecord(saved);
  }

  async updateCategory(id: number, patch: UpdateCategoryInput): Promise<CategoryRecord | null> {
    const existing = await this.manager.findOne(CategoryEntity, { where: { id } });
    if (!existing) {
      return null;
    }
    if (patch.name !== undefined) existing.name = patch.name;
    if (patch.description !== undefined) existing.description = patch.description;
    if (patch.active !== undefined) existing.active = patch.active;
    existing.updatedAt = new Date();
    const saved = await this.manager.save(CategoryEntity, existing);
    return this.toCategoryRecord(saved);
  }

  // Requests
  async findRequestById(id: number): Promise<ServiceRequestRecord | null> {
    const entity = await this.manager.findOne(ServiceRequestEntity, { where: { id } });
    return entity ? this.toRequestRecord(entity) : null;
  }

  async listRequests(): Promise<ServiceRequestRecord[]> {
    const entities = await this.manager.find(ServiceRequestEntity, {
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toRequestRecord(e));
  }

  async countActiveRequestsByRequester(requesterId: number): Promise<number> {
    const activeStatuses = Array.from(ACTIVE_REQUEST_STATUSES);
    return this.manager
      .getRepository(ServiceRequestEntity)
      .createQueryBuilder('r')
      .where('r.requesterId = :requesterId', { requesterId })
      .andWhere('r.status IN (:...statuses)', { statuses: activeStatuses })
      .getCount();
  }

  async countActiveWorkloadByTechnician(technicianId: number): Promise<number> {
    const workloadStatuses = Array.from(TECHNICIAN_WORKLOAD_STATUSES);
    return this.manager
      .getRepository(ServiceRequestEntity)
      .createQueryBuilder('r')
      .where('r.assignedTechnicianId = :technicianId', { technicianId })
      .andWhere('r.status IN (:...statuses)', { statuses: workloadStatuses })
      .getCount();
  }

  async createRequest(input: CreateRequestInput): Promise<ServiceRequestRecord> {
    const now = new Date();
    const createdAt = input.createdAt ? new Date(input.createdAt) : now;
    const updatedAt = input.updatedAt ? new Date(input.updatedAt) : now;

    const entity = this.manager.create(ServiceRequestEntity, {
      title: input.title,
      description: input.description,
      categoryId: input.categoryId,
      building: input.building,
      room: input.room,
      priority: input.priority,
      requesterId: input.requesterId,
      assignedTechnicianId: input.assignedTechnicianId ?? null,
      lastResolvedByTechnicianId: input.lastResolvedByTechnicianId ?? null,
      status: input.status ?? RequestStatus.OPEN,
      resolutionNote: input.resolutionNote ?? null,
      createdAt,
      updatedAt,
    });
    const saved = await this.manager.save(ServiceRequestEntity, entity);
    return this.toRequestRecord(saved);
  }

  async updateRequest(id: number, patch: UpdateRequestInput): Promise<ServiceRequestRecord | null> {
    const existing = await this.manager.findOne(ServiceRequestEntity, { where: { id } });
    if (!existing) {
      return null;
    }

    if (patch.title !== undefined) existing.title = patch.title;
    if (patch.description !== undefined) existing.description = patch.description;
    if (patch.categoryId !== undefined) existing.categoryId = patch.categoryId;
    if (patch.building !== undefined) existing.building = patch.building;
    if (patch.room !== undefined) existing.room = patch.room;
    if (patch.priority !== undefined) existing.priority = patch.priority;
    if (patch.assignedTechnicianId !== undefined) {
      existing.assignedTechnicianId = patch.assignedTechnicianId;
    }
    if (patch.lastResolvedByTechnicianId !== undefined) {
      existing.lastResolvedByTechnicianId = patch.lastResolvedByTechnicianId;
    }
    if (patch.status !== undefined) existing.status = patch.status;
    if (patch.resolutionNote !== undefined) existing.resolutionNote = patch.resolutionNote;
    existing.updatedAt = patch.updatedAt ? new Date(patch.updatedAt) : new Date();

    const saved = await this.manager.save(ServiceRequestEntity, existing);
    return this.toRequestRecord(saved);
  }

  // Status history
  async listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]> {
    const entities = await this.manager.find(StatusHistoryEntity, {
      where: { requestId },
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toHistoryRecord(e));
  }

  async addStatusHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord> {
    const entity = this.manager.create(StatusHistoryEntity, {
      requestId: input.requestId,
      oldStatus: input.oldStatus,
      newStatus: input.newStatus,
      actorId: input.actorId,
      timestamp: input.timestamp ? new Date(input.timestamp) : new Date(),
      note: input.note ?? null,
    });
    const saved = await this.manager.save(StatusHistoryEntity, entity);
    return this.toHistoryRecord(saved);
  }

  // Feedback
  async findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | null> {
    const entity = await this.manager.findOne(FeedbackEntity, { where: { requestId } });
    return entity ? this.toFeedbackRecord(entity) : null;
  }

  async listFeedbacks(): Promise<FeedbackRecord[]> {
    const entities = await this.manager.find(FeedbackEntity, { order: { id: 'ASC' } });
    return entities.map((e) => this.toFeedbackRecord(e));
  }

  async createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord> {
    const entity = this.manager.create(FeedbackEntity, {
      requestId: input.requestId,
      requesterId: input.requesterId,
      technicianId: input.technicianId,
      rating: input.rating,
      comment: input.comment ?? null,
      createdAt: new Date(),
    });
    const saved = await this.manager.save(FeedbackEntity, entity);
    return this.toFeedbackRecord(saved);
  }

  private toIso(val: Date | string): string {
    return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
  }

  private toUserRecord(entity: UserEntity): UserRecord {
    const ids = (entity.supportedCategories ?? []).map((c) => c.id).sort((a, b) => a - b);
    return {
      id: entity.id,
      fullName: entity.fullName,
      email: entity.email,
      passwordHash: entity.passwordHash,
      role: entity.role,
      supportedCategoryIds: ids,
      createdAt: this.toIso(entity.createdAt),
    };
  }

  private toCategoryRecord(entity: CategoryEntity): CategoryRecord {
    return {
      id: entity.id,
      name: entity.name,
      description: entity.description,
      active: Boolean(entity.active),
      createdAt: this.toIso(entity.createdAt),
      updatedAt: this.toIso(entity.updatedAt),
    };
  }

  private toRequestRecord(entity: ServiceRequestEntity): ServiceRequestRecord {
    return {
      id: entity.id,
      title: entity.title,
      description: entity.description,
      categoryId: entity.categoryId,
      building: entity.building,
      room: entity.room,
      priority: entity.priority,
      requesterId: entity.requesterId,
      assignedTechnicianId: entity.assignedTechnicianId ?? null,
      lastResolvedByTechnicianId: entity.lastResolvedByTechnicianId ?? null,
      status: entity.status,
      resolutionNote: entity.resolutionNote ?? null,
      createdAt: this.toIso(entity.createdAt),
      updatedAt: this.toIso(entity.updatedAt),
    };
  }

  private toHistoryRecord(entity: StatusHistoryEntity): StatusHistoryRecord {
    return {
      id: entity.id,
      requestId: entity.requestId,
      oldStatus: entity.oldStatus ?? null,
      newStatus: entity.newStatus,
      actorId: entity.actorId,
      timestamp: this.toIso(entity.timestamp),
      note: entity.note ?? null,
    };
  }

  private toFeedbackRecord(entity: FeedbackEntity): FeedbackRecord {
    return {
      id: entity.id,
      requestId: entity.requestId,
      requesterId: entity.requesterId,
      technicianId: entity.technicianId,
      rating: entity.rating,
      comment: entity.comment ?? null,
      createdAt: this.toIso(entity.createdAt),
    };
  }
}
