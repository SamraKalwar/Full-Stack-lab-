import { Inject, Injectable } from '@nestjs/common';
import { FIXFLOW_STORE } from '../common/constants/tokens';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import {
  ACTIVE_REQUEST_STATUSES,
  RequestStatus,
  TECHNICIAN_WORKLOAD_STATUSES,
} from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import {
  MAX_ACTIVE_REQUESTS_PER_REQUESTER,
  MAX_CONCURRENT_JOBS_PER_TECHNICIAN,
} from '../requests/requests.service';
import {
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
} from '../storage/fixflow-store.interface';

export type StatusCounts = Record<RequestStatus, number>;

@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async getDashboard(user: AuthenticatedUser) {
    if (user.role === Role.REQUESTER) {
      return this.getRequesterDashboard(user.id);
    }
    if (user.role === Role.TECHNICIAN) {
      return this.getTechnicianDashboard(user.id);
    }
    return this.getDispatcherDashboard();
  }

  private async getRequesterDashboard(requesterId: number) {
    const requests = await this.store.listRequests();
    const own = requests.filter((r) => r.requesterId === requesterId);
    const countsByStatus = this.countByStatus(own);
    const activeCount = own.filter((r) => ACTIVE_REQUEST_STATUSES.has(r.status)).length;

    return {
      role: Role.REQUESTER,
      countsByStatus,
      activeCount,
      maxActiveRequests: MAX_ACTIVE_REQUESTS_PER_REQUESTER,
      totalCount: own.length,
    };
  }

  private async getTechnicianDashboard(technicianId: number) {
    const [requests, feedbacks] = await Promise.all([
      this.store.listRequests(),
      this.store.listFeedbacks(),
    ]);

    const assigned = requests.filter((r) => r.assignedTechnicianId === technicianId);
    const assignedCountsByStatus = this.countByStatus(assigned);
    const currentWorkload = assigned.filter((r) =>
      TECHNICIAN_WORKLOAD_STATUSES.has(r.status),
    ).length;

    const techFeedbacks = feedbacks.filter((f) => f.technicianId === technicianId);
    const { feedbackCount, averageRating } = this.computeRatingStats(techFeedbacks);

    return {
      role: Role.TECHNICIAN,
      assignedCountsByStatus,
      currentWorkload,
      maxWorkload: MAX_CONCURRENT_JOBS_PER_TECHNICIAN,
      feedbackCount,
      averageRating,
    };
  }

  private async getDispatcherDashboard() {
    const [requests, categories, technicians, feedbacks] = await Promise.all([
      this.store.listRequests(),
      this.store.listCategories(false),
      this.store.listUsersByRole(Role.TECHNICIAN),
      this.store.listFeedbacks(),
    ]);

    const countsByStatus = this.countByStatus(requests);

    const categoryCountMap = new Map<number, number>();
    for (const req of requests) {
      categoryCountMap.set(
        req.categoryId,
        (categoryCountMap.get(req.categoryId) ?? 0) + 1,
      );
    }

    const countsByCategory = categories.map((c) => ({
      categoryId: c.id,
      name: c.name,
      active: c.active,
      count: categoryCountMap.get(c.id) ?? 0,
    }));

    const technicianWorkloads = technicians.map((tech) => {
      const techJobs = requests.filter((r) => r.assignedTechnicianId === tech.id);
      const assignedCount = techJobs.filter(
        (r) => r.status === RequestStatus.ASSIGNED,
      ).length;
      const inProgressCount = techJobs.filter(
        (r) => r.status === RequestStatus.IN_PROGRESS,
      ).length;
      const currentWorkload = assignedCount + inProgressCount;

      const techFeedbacks = feedbacks.filter((f) => f.technicianId === tech.id);
      const { feedbackCount, averageRating } = this.computeRatingStats(techFeedbacks);

      return {
        technicianId: tech.id,
        fullName: tech.fullName,
        email: tech.email,
        supportedCategoryIds: [...tech.supportedCategoryIds],
        assignedCount,
        inProgressCount,
        currentWorkload,
        maxWorkload: MAX_CONCURRENT_JOBS_PER_TECHNICIAN,
        feedbackCount,
        averageRating,
      };
    });

    return {
      role: Role.DISPATCHER,
      countsByStatus,
      countsByCategory,
      technicianWorkloads,
      totalRequests: requests.length,
    };
  }

  private countByStatus(requests: ServiceRequestRecord[]): StatusCounts {
    const counts: StatusCounts = {
      [RequestStatus.OPEN]: 0,
      [RequestStatus.ASSIGNED]: 0,
      [RequestStatus.IN_PROGRESS]: 0,
      [RequestStatus.RESOLVED]: 0,
      [RequestStatus.CLOSED]: 0,
      [RequestStatus.CANCELLED]: 0,
    };
    for (const r of requests) {
      counts[r.status] += 1;
    }
    return counts;
  }

  private computeRatingStats(feedbacks: FeedbackRecord[]): {
    feedbackCount: number;
    averageRating: number | null;
  } {
    const feedbackCount = feedbacks.length;
    if (feedbackCount === 0) {
      return { feedbackCount: 0, averageRating: null };
    }
    const sum = feedbacks.reduce((acc, f) => acc + f.rating, 0);
    const averageRating = Math.round((sum / feedbackCount) * 100) / 100;
    return { feedbackCount, averageRating };
  }
}
