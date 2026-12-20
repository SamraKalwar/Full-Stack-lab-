import * as bcrypt from 'bcryptjs';
import { RequestPriority } from '../common/enums/request-priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { FixFlowStore } from './fixflow-store.interface';

export const DEMO_PASSWORD = 'Password123';

export interface SeedSummary {
  categories: number;
  users: number;
  requests: number;
  feedbacks: number;
}

export async function seedFixFlowStore(
  store: FixFlowStore,
  options: { reset?: boolean } = { reset: true },
): Promise<SeedSummary> {
  if (options.reset !== false) {
    await store.reset();
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Seed 4 required categories
  const electrical = await store.createCategory({
    name: 'Electrical',
    description: 'Power outlets, lighting, circuit breakers, projectors, and electrical wiring.',
    active: true,
  });
  const plumbing = await store.createCategory({
    name: 'Plumbing',
    description: 'Water supply lines, leaking pipes, sinks, restrooms, and drainage systems.',
    active: true,
  });
  const itSupport = await store.createCategory({
    name: 'IT Support',
    description: 'Classroom AV equipment, Wi-Fi access points, lab workstations, and network drops.',
    active: true,
  });
  const furniture = await store.createCategory({
    name: 'Furniture',
    description: 'Classroom desks, chairs, whiteboards, doors, locks, and cabinets.',
    active: true,
  });

  // 2. Seed at least 1 dispatcher, 3 technicians, and 2 requesters
  const dispatcher = await store.createUser({
    fullName: 'Amina Tariq',
    email: 'dispatcher@fixflow.edu',
    passwordHash,
    role: Role.DISPATCHER,
    supportedCategoryIds: [],
  });

  const tech1 = await store.createUser({
    fullName: 'Bilal Ahmed',
    email: 'tech1@fixflow.edu',
    passwordHash,
    role: Role.TECHNICIAN,
    supportedCategoryIds: [electrical.id, itSupport.id],
  });

  const tech2 = await store.createUser({
    fullName: 'Sara Khan',
    email: 'tech2@fixflow.edu',
    passwordHash,
    role: Role.TECHNICIAN,
    supportedCategoryIds: [plumbing.id, furniture.id],
  });

  const tech3 = await store.createUser({
    fullName: 'Usman Raza',
    email: 'tech3@fixflow.edu',
    passwordHash,
    role: Role.TECHNICIAN,
    supportedCategoryIds: [electrical.id, plumbing.id, itSupport.id, furniture.id],
  });

  const requester1 = await store.createUser({
    fullName: 'Hassan Ali',
    email: 'requester1@fixflow.edu',
    passwordHash,
    role: Role.REQUESTER,
    supportedCategoryIds: [],
  });

  const requester2 = await store.createUser({
    fullName: 'Zainab Noor',
    email: 'requester2@fixflow.edu',
    passwordHash,
    role: Role.REQUESTER,
    supportedCategoryIds: [],
  });

  // 3. Seed representative requests across workflow states
  const t0 = '2026-11-20T09:00:00.000Z';
  const t1 = '2026-11-20T10:00:00.000Z';
  const t2 = '2026-11-20T11:00:00.000Z';
  const t3 = '2026-11-21T09:30:00.000Z';
  const t4 = '2026-11-21T12:00:00.000Z';
  const t5 = '2026-11-22T08:15:00.000Z';
  const t6 = '2026-11-22T14:45:00.000Z';

  // Request 1: OPEN (requester1)
  const req1 = await store.createRequest({
    title: 'Projector flickering in Lecture Hall A',
    description:
      'Ceiling-mounted projector dims intermittently and shuts off after ten minutes of lecture use.',
    categoryId: electrical.id,
    building: 'Academic Block A',
    room: 'LH-101',
    priority: RequestPriority.HIGH,
    requesterId: requester1.id,
    status: RequestStatus.OPEN,
    createdAt: t0,
    updatedAt: t0,
  });
  await store.addStatusHistory({
    requestId: req1.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    timestamp: t0,
    note: 'Request submitted',
  });

  // Request 2: IN_PROGRESS (requester1, tech1)
  const req2 = await store.createRequest({
    title: 'Lab 3 network switches offline',
    description:
      'Row 2 Ethernet ports in Computer Lab 3 have no link light and students cannot access lab servers.',
    categoryId: itSupport.id,
    building: 'CS Building',
    room: 'Lab-3',
    priority: RequestPriority.HIGH,
    requesterId: requester1.id,
    assignedTechnicianId: tech1.id,
    status: RequestStatus.IN_PROGRESS,
    createdAt: t1,
    updatedAt: t3,
  });
  await store.addStatusHistory({
    requestId: req2.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    timestamp: t1,
    note: 'Request submitted',
  });
  await store.addStatusHistory({
    requestId: req2.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    timestamp: t2,
    note: `Assigned to technician #${tech1.id}`,
  });
  await store.addStatusHistory({
    requestId: req2.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech1.id,
    timestamp: t3,
    note: 'Work started',
  });

  // Request 3: ASSIGNED (requester2, tech2)
  const req3 = await store.createRequest({
    title: 'Leaking pipe under sink in Block B',
    description:
      'Continuous water drip beneath the washbasin drain trap causing puddles on the restroom floor.',
    categoryId: plumbing.id,
    building: 'Academic Block B',
    room: '204-Washroom',
    priority: RequestPriority.MEDIUM,
    requesterId: requester2.id,
    assignedTechnicianId: tech2.id,
    status: RequestStatus.ASSIGNED,
    createdAt: t2,
    updatedAt: t4,
  });
  await store.addStatusHistory({
    requestId: req3.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester2.id,
    timestamp: t2,
    note: 'Request submitted',
  });
  await store.addStatusHistory({
    requestId: req3.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    timestamp: t4,
    note: `Assigned to technician #${tech2.id}`,
  });

  // Request 4: CLOSED with Feedback (requester1, resolved by tech1)
  const req4 = await store.createRequest({
    title: 'Broken power socket near podium',
    description:
      'Wall electrical outlet next to the instructor podium is loose and sparks slightly when plugged in.',
    categoryId: electrical.id,
    building: 'Engineering Wing',
    room: 'E-12',
    priority: RequestPriority.HIGH,
    requesterId: requester1.id,
    assignedTechnicianId: tech1.id,
    lastResolvedByTechnicianId: tech1.id,
    status: RequestStatus.CLOSED,
    resolutionNote: 'Replaced damaged wall receptacle and verified grounding with multimeter.',
    createdAt: t0,
    updatedAt: t5,
  });
  await store.addStatusHistory({
    requestId: req4.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    timestamp: t0,
    note: 'Request submitted',
  });
  await store.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    timestamp: t1,
    note: `Assigned to technician #${tech1.id}`,
  });
  await store.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech1.id,
    timestamp: t2,
    note: 'Work started',
  });
  await store.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.IN_PROGRESS,
    newStatus: RequestStatus.RESOLVED,
    actorId: tech1.id,
    timestamp: t4,
    note: 'Replaced damaged wall receptacle and verified grounding with multimeter.',
  });
  await store.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.RESOLVED,
    newStatus: RequestStatus.CLOSED,
    actorId: requester1.id,
    timestamp: t5,
    note: 'Completion confirmed by requester',
  });
  await store.createFeedback({
    requestId: req4.id,
    requesterId: requester1.id,
    technicianId: tech1.id,
    rating: 5,
    comment: 'Prompt and safe repair before morning classes.',
  });

  // Request 5: RESOLVED awaiting confirmation (requester2, tech3)
  const req5 = await store.createRequest({
    title: 'Loose whiteboard mounting bracket',
    description:
      'Top-right wall bracket on the main lecture whiteboard has detached from the drywall anchor.',
    categoryId: furniture.id,
    building: 'Humanities Block',
    room: 'H-205',
    priority: RequestPriority.LOW,
    requesterId: requester2.id,
    assignedTechnicianId: tech3.id,
    lastResolvedByTechnicianId: tech3.id,
    status: RequestStatus.RESOLVED,
    resolutionNote: 'Re-anchored mounting rail using heavy-duty toggle bolts and leveled board.',
    createdAt: t1,
    updatedAt: t6,
  });
  await store.addStatusHistory({
    requestId: req5.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester2.id,
    timestamp: t1,
    note: 'Request submitted',
  });
  await store.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    timestamp: t2,
    note: `Assigned to technician #${tech3.id}`,
  });
  await store.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech3.id,
    timestamp: t3,
    note: 'Work started',
  });
  await store.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.IN_PROGRESS,
    newStatus: RequestStatus.RESOLVED,
    actorId: tech3.id,
    timestamp: t6,
    note: 'Re-anchored mounting rail using heavy-duty toggle bolts and leveled board.',
  });

  // Request 6: CANCELLED (requester1)
  const req6 = await store.createRequest({
    title: 'Duplicate Wi-Fi complaint in Library',
    description:
      'Submitted duplicate ticket for second-floor reading hall wireless signal drop.',
    categoryId: itSupport.id,
    building: 'Central Library',
    room: 'Reading-2F',
    priority: RequestPriority.LOW,
    requesterId: requester1.id,
    status: RequestStatus.CANCELLED,
    createdAt: t2,
    updatedAt: t3,
  });
  await store.addStatusHistory({
    requestId: req6.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    timestamp: t2,
    note: 'Request submitted',
  });
  await store.addStatusHistory({
    requestId: req6.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.CANCELLED,
    actorId: requester1.id,
    timestamp: t3,
    note: 'Cancelled by requester',
  });

  return {
    categories: 4,
    users: 6,
    requests: 6,
    feedbacks: 1,
  };
}
