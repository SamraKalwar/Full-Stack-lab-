import { Test } from '@nestjs/testing';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { RequestPriority } from '../common/enums/request-priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { RequestsModule } from '../requests/requests.module';
import { RequestsService } from '../requests/requests.service';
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

/**
 * Second lightweight fake implementation of FixFlowStore used to verify
 * that business services depend strictly on the FIXFLOW_STORE contract
 * and can be swapped without editing any business-service code.
 */
class FakeMapFixFlowStore implements FixFlowStore {
  public readonly users = new Map<number, UserRecord>();
  public readonly categories = new Map<number, CategoryRecord>();
  public readonly requests = new Map<number, ServiceRequestRecord>();
  public readonly history: StatusHistoryRecord[] = [];
  public readonly feedbacks = new Map<number, FeedbackRecord>();
  private seq = 100;

  async withTransaction<T>(work: (tx: FixFlowStore) => T | Promise<T>): Promise<T> {
    return work(this);
  }

  async reset(): Promise<void> {
    this.users.clear();
    this.categories.clear();
    this.requests.clear();
    this.history.length = 0;
    this.feedbacks.clear();
  }

  async findUserById(id: number): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === normalizedEmail) return user;
    }
    return null;
  }

  async listUsersByRole(role: Role): Promise<UserRecord[]> {
    return [...this.users.values()].filter((u) => u.role === role);
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const record: UserRecord = {
      id: ++this.seq,
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      supportedCategoryIds: input.supportedCategoryIds ?? [],
      createdAt: new Date().toISOString(),
    };
    this.users.set(record.id, record);
    return record;
  }

  async findCategoryById(id: number): Promise<CategoryRecord | null> {
    return this.categories.get(id) ?? null;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | null> {
    const target = name.trim().toLowerCase();
    for (const cat of this.categories.values()) {
      if (cat.name.trim().toLowerCase() === target) return cat;
    }
    return null;
  }

  async listCategories(activeOnly = false): Promise<CategoryRecord[]> {
    const all = [...this.categories.values()];
    return activeOnly ? all.filter((c) => c.active) : all;
  }

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    const now = new Date().toISOString();
    const record: CategoryRecord = {
      id: ++this.seq,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(record.id, record);
    return record;
  }

  async updateCategory(
    id: number,
    patch: UpdateCategoryInput,
  ): Promise<CategoryRecord | null> {
    const existing = this.categories.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.categories.set(id, updated);
    return updated;
  }

  async findRequestById(id: number): Promise<ServiceRequestRecord | null> {
    return this.requests.get(id) ?? null;
  }

  async listRequests(): Promise<ServiceRequestRecord[]> {
    return [...this.requests.values()];
  }

  async countActiveRequestsByRequester(requesterId: number): Promise<number> {
    return [...this.requests.values()].filter(
      (r) =>
        r.requesterId === requesterId &&
        r.status !== RequestStatus.CLOSED &&
        r.status !== RequestStatus.CANCELLED,
    ).length;
  }

  async countActiveWorkloadByTechnician(technicianId: number): Promise<number> {
    return [...this.requests.values()].filter(
      (r) =>
        r.assignedTechnicianId === technicianId &&
        (r.status === RequestStatus.ASSIGNED || r.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  async createRequest(input: CreateRequestInput): Promise<ServiceRequestRecord> {
    const now = new Date().toISOString();
    const record: ServiceRequestRecord = {
      id: ++this.seq,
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
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now,
    };
    this.requests.set(record.id, record);
    return record;
  }

  async updateRequest(
    id: number,
    patch: UpdateRequestInput,
  ): Promise<ServiceRequestRecord | null> {
    const existing = this.requests.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...patch,
      updatedAt: patch.updatedAt ?? new Date().toISOString(),
    };
    this.requests.set(id, updated);
    return updated;
  }

  async listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]> {
    return this.history.filter((h) => h.requestId === requestId);
  }

  async addStatusHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord> {
    const record: StatusHistoryRecord = {
      id: ++this.seq,
      requestId: input.requestId,
      oldStatus: input.oldStatus,
      newStatus: input.newStatus,
      actorId: input.actorId,
      timestamp: input.timestamp ?? new Date().toISOString(),
      note: input.note ?? null,
    };
    this.history.push(record);
    return record;
  }

  async findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | null> {
    for (const fb of this.feedbacks.values()) {
      if (fb.requestId === requestId) return fb;
    }
    return null;
  }

  async listFeedbacks(): Promise<FeedbackRecord[]> {
    return [...this.feedbacks.values()];
  }

  async createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord> {
    const record: FeedbackRecord = {
      id: ++this.seq,
      requestId: input.requestId,
      requesterId: input.requesterId,
      technicianId: input.technicianId,
      rating: input.rating,
      comment: input.comment ?? null,
      createdAt: new Date().toISOString(),
    };
    this.feedbacks.set(record.id, record);
    return record;
  }
}

describe('FIXFLOW_STORE provider replacement', () => {
  it('swaps InMemoryFixFlowStore with FakeMapFixFlowStore without editing RequestsService', async () => {
    const fakeStore = new FakeMapFixFlowStore();
    const category = await fakeStore.createCategory({
      name: 'HVAC',
      description: 'Heating, ventilation, and air conditioning systems.',
      active: true,
    });
    const requester = await fakeStore.createUser({
      fullName: 'Fake Test Requester',
      email: 'fake.requester@fixflow.edu',
      passwordHash: 'hashed',
      role: Role.REQUESTER,
    });

    const moduleRef = await Test.createTestingModule({
      imports: [RequestsModule],
    })
      .overrideProvider(FIXFLOW_STORE)
      .useValue(fakeStore)
      .compile();

    const requestsService = moduleRef.get(RequestsService);

    const created = await requestsService.create(
      {
        id: requester.id,
        email: requester.email,
        fullName: requester.fullName,
        role: Role.REQUESTER,
      },
      {
        title: 'AC unit leaking in Auditorium',
        description:
          'Split AC unit near stage right is dripping condensation onto electrical floor box.',
        categoryId: category.id,
        building: 'Auditorium',
        room: 'Main-1',
        priority: RequestPriority.HIGH,
      },
    );

    expect(created.id).toBeGreaterThan(100);
    expect(created.status).toBe(RequestStatus.OPEN);
    expect(fakeStore.requests.size).toBe(1);
    expect(fakeStore.history.length).toBe(1);
    expect(fakeStore.history[0].newStatus).toBe(RequestStatus.OPEN);

    await moduleRef.close();
  });
});
