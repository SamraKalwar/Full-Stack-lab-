import { Injectable } from '@nestjs/common';
import {
  ACTIVE_REQUEST_STATUSES,
  TECHNICIAN_WORKLOAD_STATUSES,
} from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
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

interface StoreSnapshot {
  users: UserRecord[];
  categories: CategoryRecord[];
  requests: ServiceRequestRecord[];
  history: StatusHistoryRecord[];
  feedbacks: FeedbackRecord[];
  nextUserId: number;
  nextCategoryId: number;
  nextRequestId: number;
  nextHistoryId: number;
  nextFeedbackId: number;
}

@Injectable()
export class InMemoryFixFlowStore implements FixFlowStore {
  private users: UserRecord[] = [];
  private categories: CategoryRecord[] = [];
  private requests: ServiceRequestRecord[] = [];
  private history: StatusHistoryRecord[] = [];
  private feedbacks: FeedbackRecord[] = [];

  private nextUserId = 1;
  private nextCategoryId = 1;
  private nextRequestId = 1;
  private nextHistoryId = 1;
  private nextFeedbackId = 1;

  private txQueue: Promise<void> = Promise.resolve();
  private inTransaction = false;

  async withTransaction<T>(work: (tx: FixFlowStore) => T | Promise<T>): Promise<T> {
    if (this.inTransaction) {
      return work(this);
    }

    let releaseLock!: () => void;
    const prevLock = this.txQueue;
    this.txQueue = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    await prevLock;
    const snapshot = this.takeSnapshot();
    this.inTransaction = true;

    try {
      return await work(this);
    } catch (err) {
      this.restoreSnapshot(snapshot);
      throw err;
    } finally {
      this.inTransaction = false;
      releaseLock();
    }
  }

  async reset(): Promise<void> {
    this.users = [];
    this.categories = [];
    this.requests = [];
    this.history = [];
    this.feedbacks = [];
    this.nextUserId = 1;
    this.nextCategoryId = 1;
    this.nextRequestId = 1;
    this.nextHistoryId = 1;
    this.nextFeedbackId = 1;
  }

  // Users
  async findUserById(id: number): Promise<UserRecord | null> {
    const user = this.users.find((u) => u.id === id);
    return user ? this.cloneUser(user) : null;
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | null> {
    const user = this.users.find((u) => u.email === normalizedEmail);
    return user ? this.cloneUser(user) : null;
  }

  async listUsersByRole(role: Role): Promise<UserRecord[]> {
    return this.users.filter((u) => u.role === role).map((u) => this.cloneUser(u));
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = {
      id: this.nextUserId++,
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      supportedCategoryIds: [...(input.supportedCategoryIds ?? [])],
      createdAt: new Date().toISOString(),
    };
    this.users.push(user);
    return this.cloneUser(user);
  }

  // Categories
  async findCategoryById(id: number): Promise<CategoryRecord | null> {
    const category = this.categories.find((c) => c.id === id);
    return category ? { ...category } : null;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | null> {
    const normalized = name.trim().toLowerCase();
    const category = this.categories.find((c) => c.name.trim().toLowerCase() === normalized);
    return category ? { ...category } : null;
  }

  async listCategories(activeOnly = false): Promise<CategoryRecord[]> {
    const list = activeOnly ? this.categories.filter((c) => c.active) : this.categories;
    return list.map((c) => ({ ...c }));
  }

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    const now = new Date().toISOString();
    const category: CategoryRecord = {
      id: this.nextCategoryId++,
      name: input.name,
      description: input.description,
      active: input.active,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.push(category);
    return { ...category };
  }

  async updateCategory(id: number, patch: UpdateCategoryInput): Promise<CategoryRecord | null> {
    const idx = this.categories.findIndex((c) => c.id === id);
    if (idx === -1) {
      return null;
    }
    const existing = this.categories[idx];
    const updated: CategoryRecord = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.active !== undefined ? { active: patch.active } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.categories[idx] = updated;
    return { ...updated };
  }

  // Requests
  async findRequestById(id: number): Promise<ServiceRequestRecord | null> {
    const req = this.requests.find((r) => r.id === id);
    return req ? { ...req } : null;
  }

  async listRequests(): Promise<ServiceRequestRecord[]> {
    return this.requests.map((r) => ({ ...r }));
  }

  async countActiveRequestsByRequester(requesterId: number): Promise<number> {
    return this.requests.filter(
      (r) => r.requesterId === requesterId && ACTIVE_REQUEST_STATUSES.has(r.status),
    ).length;
  }

  async countActiveWorkloadByTechnician(technicianId: number): Promise<number> {
    return this.requests.filter(
      (r) =>
        r.assignedTechnicianId === technicianId && TECHNICIAN_WORKLOAD_STATUSES.has(r.status),
    ).length;
  }

  async createRequest(input: CreateRequestInput): Promise<ServiceRequestRecord> {
    const now = new Date().toISOString();
    const req: ServiceRequestRecord = {
      id: this.nextRequestId++,
      title: input.title,
      description: input.description,
      categoryId: input.categoryId,
      building: input.building,
      room: input.room,
      priority: input.priority,
      requesterId: input.requesterId,
      assignedTechnicianId: input.assignedTechnicianId ?? null,
      lastResolvedByTechnicianId: input.lastResolvedByTechnicianId ?? null,
      status: input.status ?? ('OPEN' as ServiceRequestRecord['status']),
      resolutionNote: input.resolutionNote ?? null,
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now,
    };
    this.requests.push(req);
    return { ...req };
  }

  async updateRequest(id: number, patch: UpdateRequestInput): Promise<ServiceRequestRecord | null> {
    const idx = this.requests.findIndex((r) => r.id === id);
    if (idx === -1) {
      return null;
    }
    const existing = this.requests[idx];
    const updated: ServiceRequestRecord = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId } : {}),
      ...(patch.building !== undefined ? { building: patch.building } : {}),
      ...(patch.room !== undefined ? { room: patch.room } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.assignedTechnicianId !== undefined
        ? { assignedTechnicianId: patch.assignedTechnicianId }
        : {}),
      ...(patch.lastResolvedByTechnicianId !== undefined
        ? { lastResolvedByTechnicianId: patch.lastResolvedByTechnicianId }
        : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.resolutionNote !== undefined ? { resolutionNote: patch.resolutionNote } : {}),
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.requests[idx] = updated;
    return { ...updated };
  }

  // History
  async listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]> {
    return this.history
      .filter((h) => h.requestId === requestId)
      .sort((a, b) => a.id - b.id)
      .map((h) => ({ ...h }));
  }

  async addStatusHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord> {
    const record: StatusHistoryRecord = {
      id: this.nextHistoryId++,
      requestId: input.requestId,
      oldStatus: input.oldStatus,
      newStatus: input.newStatus,
      actorId: input.actorId,
      timestamp: input.timestamp ?? new Date().toISOString(),
      note: input.note ?? null,
    };
    this.history.push(record);
    return { ...record };
  }

  // Feedback
  async findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | null> {
    const fb = this.feedbacks.find((f) => f.requestId === requestId);
    return fb ? { ...fb } : null;
  }

  async listFeedbacks(): Promise<FeedbackRecord[]> {
    return this.feedbacks.map((f) => ({ ...f }));
  }

  async createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord> {
    const fb: FeedbackRecord = {
      id: this.nextFeedbackId++,
      requestId: input.requestId,
      requesterId: input.requesterId,
      technicianId: input.technicianId,
      rating: input.rating,
      comment: input.comment ?? null,
      createdAt: new Date().toISOString(),
    };
    this.feedbacks.push(fb);
    return { ...fb };
  }

  private cloneUser(user: UserRecord): UserRecord {
    return {
      ...user,
      supportedCategoryIds: [...user.supportedCategoryIds],
    };
  }

  private takeSnapshot(): StoreSnapshot {
    return {
      users: this.users.map((u) => this.cloneUser(u)),
      categories: this.categories.map((c) => ({ ...c })),
      requests: this.requests.map((r) => ({ ...r })),
      history: this.history.map((h) => ({ ...h })),
      feedbacks: this.feedbacks.map((f) => ({ ...f })),
      nextUserId: this.nextUserId,
      nextCategoryId: this.nextCategoryId,
      nextRequestId: this.nextRequestId,
      nextHistoryId: this.nextHistoryId,
      nextFeedbackId: this.nextFeedbackId,
    };
  }

  private restoreSnapshot(snapshot: StoreSnapshot): void {
    this.users = snapshot.users;
    this.categories = snapshot.categories;
    this.requests = snapshot.requests;
    this.history = snapshot.history;
    this.feedbacks = snapshot.feedbacks;
    this.nextUserId = snapshot.nextUserId;
    this.nextCategoryId = snapshot.nextCategoryId;
    this.nextRequestId = snapshot.nextRequestId;
    this.nextHistoryId = snapshot.nextHistoryId;
    this.nextFeedbackId = snapshot.nextFeedbackId;
  }
}
