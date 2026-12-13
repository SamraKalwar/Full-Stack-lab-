import { RequestPriority } from '../common/enums/request-priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRequestRecord {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  requesterId: number;
  assignedTechnicianId: number | null;
  lastResolvedByTechnicianId: number | null;
  status: RequestStatus;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryRecord {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp: string;
  note: string | null;
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface CreateUserInput {
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  supportedCategoryIds?: number[];
}

export interface CreateCategoryInput {
  name: string;
  description: string;
  active: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  active?: boolean;
}

export interface CreateRequestInput {
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  requesterId: number;
  assignedTechnicianId?: number | null;
  lastResolvedByTechnicianId?: number | null;
  status?: RequestStatus;
  resolutionNote?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateRequestInput {
  title?: string;
  description?: string;
  categoryId?: number;
  building?: string;
  room?: string;
  priority?: RequestPriority;
  assignedTechnicianId?: number | null;
  lastResolvedByTechnicianId?: number | null;
  status?: RequestStatus;
  resolutionNote?: string | null;
  updatedAt?: string;
}

export interface CreateHistoryInput {
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp?: string;
  note?: string | null;
}

export interface CreateFeedbackInput {
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment?: string | null;
}

export interface FixFlowStore {
  withTransaction<T>(work: (tx: FixFlowStore) => T | Promise<T>): Promise<T>;
  reset(): Promise<void>;

  // Users
  findUserById(id: number): Promise<UserRecord | null>;
  findUserByEmail(normalizedEmail: string): Promise<UserRecord | null>;
  listUsersByRole(role: Role): Promise<UserRecord[]>;
  createUser(input: CreateUserInput): Promise<UserRecord>;

  // Categories
  findCategoryById(id: number): Promise<CategoryRecord | null>;
  findCategoryByName(name: string): Promise<CategoryRecord | null>;
  listCategories(activeOnly?: boolean): Promise<CategoryRecord[]>;
  createCategory(input: CreateCategoryInput): Promise<CategoryRecord>;
  updateCategory(id: number, patch: UpdateCategoryInput): Promise<CategoryRecord | null>;

  // Requests
  findRequestById(id: number): Promise<ServiceRequestRecord | null>;
  listRequests(): Promise<ServiceRequestRecord[]>;
  countActiveRequestsByRequester(requesterId: number): Promise<number>;
  countActiveWorkloadByTechnician(technicianId: number): Promise<number>;
  createRequest(input: CreateRequestInput): Promise<ServiceRequestRecord>;
  updateRequest(id: number, patch: UpdateRequestInput): Promise<ServiceRequestRecord | null>;

  // Status history
  listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]>;
  addStatusHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord>;

  // Feedback
  findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | null>;
  listFeedbacks(): Promise<FeedbackRecord[]>;
  createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord>;
}
