import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import {
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
} from '../storage/fixflow-store.interface';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { QueryRequestsDto } from './dto/query-requests.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

export const MAX_ACTIVE_REQUESTS_PER_REQUESTER = 5;
export const MAX_CONCURRENT_JOBS_PER_TECHNICIAN = 3;

export interface PaginatedRequestsResult {
  items: ServiceRequestRecord[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface RequestDetailsResult extends ServiceRequestRecord {
  category: CategoryRecord | null;
  assignment: {
    technicianId: number;
    fullName: string;
    email: string;
  } | null;
  history: StatusHistoryRecord[];
  feedback: FeedbackRecord | null;
}

@Injectable()
export class RequestsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async create(
    user: AuthenticatedUser,
    dto: CreateRequestDto,
  ): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const category = await tx.findCategoryById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category #${dto.categoryId} not found`);
      }
      if (!category.active) {
        throw new BadRequestException(
          `Category "${category.name}" is inactive and cannot accept new requests`,
        );
      }

      const activeCount = await tx.countActiveRequestsByRequester(user.id);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester active request limit (${MAX_ACTIVE_REQUESTS_PER_REQUESTER}) reached`,
        );
      }

      const now = new Date().toISOString();
      const created = await tx.createRequest({
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        requesterId: user.id,
        assignedTechnicianId: null,
        lastResolvedByTechnicianId: null,
        status: RequestStatus.OPEN,
        resolutionNote: null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId: created.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: user.id,
        timestamp: now,
        note: 'Request submitted',
      });

      return created;
    });
  }

  async list(
    user: AuthenticatedUser,
    query: QueryRequestsDto,
  ): Promise<PaginatedRequestsResult> {
    const allRequests = await this.store.listRequests();

    // Apply role scoping BEFORE filtering, totals, or pagination
    let scoped: ServiceRequestRecord[];
    if (user.role === Role.REQUESTER) {
      scoped = allRequests.filter((r) => r.requesterId === user.id);
    } else if (user.role === Role.TECHNICIAN) {
      scoped = allRequests.filter((r) => r.assignedTechnicianId === user.id);
    } else {
      scoped = allRequests;
    }

    const searchTerm = query.search?.trim().toLowerCase();
    const filtered = scoped.filter((r) => {
      if (searchTerm && !r.title.toLowerCase().includes(searchTerm)) {
        return false;
      }
      if (query.categoryId !== undefined && r.categoryId !== query.categoryId) {
        return false;
      }
      if (query.status !== undefined && r.status !== query.status) {
        return false;
      }
      if (query.priority !== undefined && r.priority !== query.priority) {
        return false;
      }
      return true;
    });

    // Sort newest first, using ID descending as tie-breaker
    filtered.sort((a, b) => {
      const timeCmp = b.createdAt.localeCompare(a.createdAt);
      if (timeCmp !== 0) {
        return timeCmp;
      }
      return b.id - a.id;
    });

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
    const startIdx = (page - 1) * limit;
    const items = filtered.slice(startIdx, startIdx + limit);

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    };
  }

  async getDetails(
    user: AuthenticatedUser,
    requestId: number,
  ): Promise<RequestDetailsResult> {
    const request = await this.store.findRequestById(requestId);
    if (!request) {
      throw new NotFoundException(`Request #${requestId} not found`);
    }

    this.assertCanViewRequest(user, request);

    const [category, assignedTech, history, feedback] = await Promise.all([
      this.store.findCategoryById(request.categoryId),
      request.assignedTechnicianId !== null
        ? this.store.findUserById(request.assignedTechnicianId)
        : Promise.resolve(null),
      this.store.listHistoryByRequestId(request.id),
      this.store.findFeedbackByRequestId(request.id),
    ]);

    return {
      ...request,
      category,
      assignment: assignedTech
        ? {
            technicianId: assignedTech.id,
            fullName: assignedTech.fullName,
            email: assignedTech.email,
          }
        : null,
      history,
      feedback,
    };
  }

  async update(
    user: AuthenticatedUser,
    requestId: number,
    dto: UpdateRequestDto,
  ): Promise<ServiceRequestRecord> {
    const hasAtLeastOneField =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.categoryId !== undefined ||
      dto.building !== undefined ||
      dto.room !== undefined ||
      dto.priority !== undefined;

    if (!hasAtLeastOneField) {
      throw new BadRequestException('Update body must contain at least one valid field');
    }

    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      // Validate ownership BEFORE revealing state-specific details
      if (request.requesterId !== user.id) {
        throw new ForbiddenException('You can only edit your own requests');
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Only OPEN requests can be edited (current status: ${request.status})`,
        );
      }

      if (dto.categoryId !== undefined) {
        const category = await tx.findCategoryById(dto.categoryId);
        if (!category) {
          throw new NotFoundException(`Category #${dto.categoryId} not found`);
        }
        if (!category.active) {
          throw new BadRequestException(
            `Category "${category.name}" is inactive and cannot be assigned`,
          );
        }
      }

      const updated = await tx.updateRequest(requestId, {
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        updatedAt: new Date().toISOString(),
      });

      if (!updated) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }
      return updated;
    });
  }

  async cancel(user: AuthenticatedUser, requestId: number): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.requesterId !== user.id) {
        throw new ForbiddenException('You can only cancel your own requests');
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Only OPEN requests can be cancelled (current status: ${request.status})`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        status: RequestStatus.CANCELLED,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.CANCELLED,
        actorId: user.id,
        timestamp: now,
        note: 'Cancelled by requester',
      });

      return updated!;
    });
  }

  async assign(
    user: AuthenticatedUser,
    requestId: number,
    dto: AssignRequestDto,
  ): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Only OPEN requests can be assigned (current status: ${request.status})`,
        );
      }

      const technician = await tx.findUserById(dto.technicianId);
      if (!technician) {
        throw new NotFoundException(`Technician #${dto.technicianId} not found`);
      }

      if (technician.role !== Role.TECHNICIAN) {
        throw new BadRequestException(
          `User #${dto.technicianId} is not a TECHNICIAN`,
        );
      }

      if (!technician.supportedCategoryIds.includes(request.categoryId)) {
        throw new BadRequestException(
          `Technician #${dto.technicianId} does not support category #${request.categoryId}`,
        );
      }

      const currentWorkload = await tx.countActiveWorkloadByTechnician(technician.id);
      if (currentWorkload >= MAX_CONCURRENT_JOBS_PER_TECHNICIAN) {
        throw new ConflictException(
          `Technician #${technician.id} already has ${MAX_CONCURRENT_JOBS_PER_TECHNICIAN} active assigned/in-progress jobs`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        assignedTechnicianId: technician.id,
        status: RequestStatus.ASSIGNED,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.ASSIGNED,
        actorId: user.id,
        timestamp: now,
        note: `Assigned to technician #${technician.id}`,
      });

      return updated!;
    });
  }

  async start(user: AuthenticatedUser, requestId: number): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.assignedTechnicianId !== user.id) {
        throw new ForbiddenException('Only the assigned technician can start this request');
      }

      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException(
          `Only ASSIGNED requests can be started (current status: ${request.status})`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        status: RequestStatus.IN_PROGRESS,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.IN_PROGRESS,
        actorId: user.id,
        timestamp: now,
        note: 'Work started',
      });

      return updated!;
    });
  }

  async resolve(
    user: AuthenticatedUser,
    requestId: number,
    dto: ResolveRequestDto,
  ): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.assignedTechnicianId !== user.id) {
        throw new ForbiddenException(
          'Only the assigned technician can resolve this request',
        );
      }

      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException(
          `Only IN_PROGRESS requests can be resolved (current status: ${request.status})`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        status: RequestStatus.RESOLVED,
        resolutionNote: dto.resolutionNote,
        lastResolvedByTechnicianId: user.id,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.IN_PROGRESS,
        newStatus: RequestStatus.RESOLVED,
        actorId: user.id,
        timestamp: now,
        note: dto.resolutionNote,
      });

      return updated!;
    });
  }

  async close(user: AuthenticatedUser, requestId: number): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.requesterId !== user.id) {
        throw new ForbiddenException('Only the owning requester can close this request');
      }

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Only RESOLVED requests can be closed (current status: ${request.status})`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        status: RequestStatus.CLOSED,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.CLOSED,
        actorId: user.id,
        timestamp: now,
        note: 'Completion confirmed by requester',
      });

      return updated!;
    });
  }

  async reopen(
    user: AuthenticatedUser,
    requestId: number,
    dto: ReopenRequestDto,
  ): Promise<ServiceRequestRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.requesterId !== user.id) {
        throw new ForbiddenException('Only the owning requester can reopen this request');
      }

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Only RESOLVED requests can be reopened (current status: ${request.status})`,
        );
      }

      const activeCount = await tx.countActiveRequestsByRequester(user.id);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester already has ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests; cannot reopen`,
        );
      }

      const now = new Date().toISOString();
      const updated = await tx.updateRequest(requestId, {
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
        resolutionNote: null,
        updatedAt: now,
      });

      await tx.addStatusHistory({
        requestId,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.OPEN,
        actorId: user.id,
        timestamp: now,
        note: dto.reason,
      });

      return updated!;
    });
  }

  async submitFeedback(
    user: AuthenticatedUser,
    requestId: number,
    dto: CreateFeedbackDto,
  ): Promise<FeedbackRecord> {
    return this.store.withTransaction(async (tx) => {
      const request = await tx.findRequestById(requestId);
      if (!request) {
        throw new NotFoundException(`Request #${requestId} not found`);
      }

      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'Only the owning requester can submit feedback for this request',
        );
      }

      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException(
          `Feedback can only be submitted for CLOSED requests (current status: ${request.status})`,
        );
      }

      const existingFeedback = await tx.findFeedbackByRequestId(requestId);
      if (existingFeedback) {
        throw new ConflictException(
          `Feedback has already been submitted for request #${requestId}`,
        );
      }

      const technicianId =
        request.lastResolvedByTechnicianId ?? request.assignedTechnicianId;
      if (!technicianId) {
        throw new ConflictException(
          'No resolving technician is associated with this request',
        );
      }

      return tx.createFeedback({
        requestId,
        requesterId: user.id,
        technicianId,
        rating: dto.rating,
        comment: dto.comment ?? null,
      });
    });
  }

  private assertCanViewRequest(
    user: AuthenticatedUser,
    request: ServiceRequestRecord,
  ): void {
    if (user.role === Role.DISPATCHER) {
      return;
    }
    if (user.role === Role.REQUESTER && request.requesterId === user.id) {
      return;
    }
    if (user.role === Role.TECHNICIAN && request.assignedTechnicianId === user.id) {
      return;
    }
    throw new ForbiddenException('You do not have access to this service request');
  }
}
