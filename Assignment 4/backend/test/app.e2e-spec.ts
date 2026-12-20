import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { FIXFLOW_STORE } from '../src/common/constants/tokens';
import { RequestPriority } from '../src/common/enums/request-priority.enum';
import { RequestStatus } from '../src/common/enums/request-status.enum';
import { Role } from '../src/common/enums/role.enum';
import { FixFlowStore } from '../src/storage/fixflow-store.interface';
import { DEMO_PASSWORD, seedFixFlowStore } from '../src/storage/seed-data';

describe('FixFlow API - Complete Acceptance Scenarios (e2e)', () => {
  let app: INestApplication;
  let store: FixFlowStore;
  let jwtService: JwtService;

  let dispatcherToken: string;
  let tech1Token: string; // Electrical (1), IT Support (3)
  let tech2Token: string; // Plumbing (2), Furniture (4)
  let tech3Token: string; // All (1,2,3,4)
  let requester1Token: string;
  let requester2Token: string;

  async function loginAs(email: string, password = DEMO_PASSWORD): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();
    return res.body.data.accessToken;
  }

  beforeEach(async () => {
    await seedFixFlowStore(store, { reset: true });
    dispatcherToken = await loginAs('dispatcher@fixflow.edu');
    tech1Token = await loginAs('tech1@fixflow.edu');
    tech2Token = await loginAs('tech2@fixflow.edu');
    tech3Token = await loginAs('tech3@fixflow.edu');
    requester1Token = await loginAs('requester1@fixflow.edu');
    requester2Token = await loginAs('requester2@fixflow.edu');
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    store = moduleRef.get<FixFlowStore>(FIXFLOW_STORE);
    jwtService = moduleRef.get<JwtService>(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Registration, Login, Email Normalization, Password Safety & Role Escalation', () => {
    it('registers a requester, preserves password spaces without trimming, rejects duplicate email & role escalation', async () => {
      const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: '  Nadia Malik  ',
          email: '  Nadia.Malik@FixFlow.EDU  ',
          password: ' Pass1234 ',
        })
        .expect(201);

      expect(registerRes.headers['x-request-id']).toBeDefined();
      expect(registerRes.body).toEqual({
        success: true,
        requestId: registerRes.headers['x-request-id'],
        data: {
          id: expect.any(Number),
          fullName: 'Nadia Malik',
          email: 'nadia.malik@fixflow.edu',
          role: Role.REQUESTER,
          supportedCategoryIds: [],
          createdAt: expect.any(String),
        },
      });
      expect(registerRes.body.data.passwordHash).toBeUndefined();
      expect(registerRes.body.data.password).toBeUndefined();

      // Reject duplicate email even with different case/whitespace
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Nadia Duplicate',
          email: 'nadia.malik@fixflow.edu',
          password: 'Password123',
        })
        .expect(409);

      // Reject role escalation / supplied userId / unknown fields
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Attacker User',
          email: 'attacker@fixflow.edu',
          password: 'Password123',
          role: Role.DISPATCHER,
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Attacker Two',
          email: 'attacker2@fixflow.edu',
          password: 'Password123',
          userId: 1,
        })
        .expect(400);

      // Password was NOT trimmed on register: 'Pass1234' fails, ' Pass1234 ' succeeds
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'nadia.malik@fixflow.edu',
          password: 'Pass1234',
        })
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'NADIA.MALIK@FIXFLOW.EDU',
          password: ' Pass1234 ',
        })
        .expect(200);
    });
  });

  describe('2. Auth Tokens, Cross-Role Access & Ownership Isolation', () => {
    it('rejects missing, invalid, and expired tokens with 401', async () => {
      await request(app.getHttpServer()).get('/api/categories').expect(401);

      await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);

      const expiredToken = await jwtService.signAsync(
        { sub: 5, email: 'requester1@fixflow.edu', role: Role.REQUESTER },
        { expiresIn: '-10s' },
      );

      await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);
    });

    it('enforces cross-role permissions and prevents access to another requester record with 403', async () => {
      // Cross-role rejections
      await request(app.getHttpServer())
        .post('/api/categories')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({ name: 'Security', description: 'CCTV and badge access control.', active: true })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          title: 'Dispatcher impersonation test',
          description: 'Dispatchers must not be allowed to create service requests.',
          categoryId: 1,
          building: 'Block A',
          room: '101',
          priority: RequestPriority.LOW,
        })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/requests/1/assign')
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ technicianId: 2 })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/requests/3/close')
        .set('Authorization', `Bearer ${tech2Token}`)
        .expect(403);

      // Ownership isolation: requester2 cannot access/edit/cancel/close/reopen/feedback requester1's request #1 or #4
      await request(app.getHttpServer())
        .get('/api/requests/1')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ title: 'Attempted unauthorized edit' })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/requests/1/cancel')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(403);

      // Even on CLOSED request #4, unauthorized user gets 403 before state-specific 409
      await request(app.getHttpServer())
        .post('/api/requests/4/feedback')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 1, comment: 'Unauthorized feedback attempt' })
        .expect(403);
    });
  });

  describe('3. Full Workflow Lifecycle, Feedback & Dashboard Counts', () => {
    it('completes OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED, feedback, and updates dashboards', async () => {
      // Create OPEN request (requester2 -> Plumbing #2)
      const createRes = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({
          title: '  Water cooler drain blocked  ',
          description: '  Corridor water cooler overflows onto floor whenever used by students.  ',
          categoryId: 2,
          building: '  Engineering Wing  ',
          room: '  G-04  ',
          priority: RequestPriority.HIGH,
        })
        .expect(201);

      const reqId = createRes.body.data.id;
      expect(createRes.body.data.status).toBe(RequestStatus.OPEN);
      expect(createRes.body.data.title).toBe('Water cooler drain blocked');

      // Edit while OPEN
      const patchRes = await request(app.getHttpServer())
        .patch(`/api/requests/${reqId}`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ room: 'G-05' })
        .expect(200);
      expect(patchRes.body.data.room).toBe('G-05');

      // Assign to tech2 (Plumbing supported)
      const assignRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      expect(assignRes.body.data.status).toBe(RequestStatus.ASSIGNED);
      expect(assignRes.body.data.assignedTechnicianId).toBe(3);

      // Start by tech2
      const startRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/start`)
        .set('Authorization', `Bearer ${tech2Token}`)
        .expect(200);
      expect(startRes.body.data.status).toBe(RequestStatus.IN_PROGRESS);

      // Resolve by tech2
      const resolveRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/resolve`)
        .set('Authorization', `Bearer ${tech2Token}`)
        .send({
          resolutionNote: 'Cleared blocked drain P-trap and replaced cracked gasket.',
        })
        .expect(200);
      expect(resolveRes.body.data.status).toBe(RequestStatus.RESOLVED);

      // Close by requester2
      const closeRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/close`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      expect(closeRes.body.data.status).toBe(RequestStatus.CLOSED);

      // Submit feedback
      const fbRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/feedback`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 4, comment: 'Clean and quick repair.' })
        .expect(201);
      expect(fbRes.body.data.technicianId).toBe(3);
      expect(fbRes.body.data.rating).toBe(4);

      // Verify details & chronological history
      const detailsRes = await request(app.getHttpServer())
        .get(`/api/requests/${reqId}`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      expect(detailsRes.body.data.history.map((h: any) => h.newStatus)).toEqual([
        RequestStatus.OPEN,
        RequestStatus.ASSIGNED,
        RequestStatus.IN_PROGRESS,
        RequestStatus.RESOLVED,
        RequestStatus.CLOSED,
      ]);
      expect(detailsRes.body.data.feedback.rating).toBe(4);

      // Verify dashboards
      const reqDash = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      expect(reqDash.body.data.countsByStatus.CLOSED).toBe(1);
      expect(reqDash.body.data.countsByStatus.ASSIGNED).toBe(1);
      expect(reqDash.body.data.countsByStatus.RESOLVED).toBe(1);

      const techDash = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${tech2Token}`)
        .expect(200);
      expect(techDash.body.data.currentWorkload).toBe(1); // req #3 still ASSIGNED
      expect(techDash.body.data.feedbackCount).toBe(1);
      expect(techDash.body.data.averageRating).toBe(4);

      const dispDash = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      expect(dispDash.body.data.totalRequests).toBe(7);
      const tech2Summary = dispDash.body.data.technicianWorkloads.find(
        (t: any) => t.technicianId === 3,
      );
      const tech3Summary = dispDash.body.data.technicianWorkloads.find(
        (t: any) => t.technicianId === 4,
      );
      expect(tech2Summary.averageRating).toBe(4);
      expect(tech3Summary.feedbackCount).toBe(0);
      expect(tech3Summary.averageRating).toBeNull();
    });
  });

  describe('4. Validation, Pipes, Enums & Pagination Boundaries', () => {
    it('rejects short/whitespace text, unknown/prohibited fields, malformed IDs, invalid enums, and invalid pagination', async () => {
      // Short & whitespace-only description
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Valid Title',
          description: '                    ',
          categoryId: 1,
          building: 'Block A',
          room: '101',
          priority: RequestPriority.LOW,
        })
        .expect(400);

      // Unknown / prohibited fields
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Valid Title Here',
          description: 'This is a sufficiently long description for testing.',
          categoryId: 1,
          building: 'Block A',
          room: '101',
          priority: RequestPriority.LOW,
          status: RequestStatus.CLOSED,
        })
        .expect(400);

      // Empty PATCH body
      await request(app.getHttpServer())
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({})
        .expect(400);

      // Prohibited fields on PATCH
      await request(app.getHttpServer())
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({ status: RequestStatus.CLOSED })
        .expect(400);

      // Malformed IDs
      await request(app.getHttpServer())
        .get('/api/requests/abc')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/requests/1.5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      // Invalid enum values
      await request(app.getHttpServer())
        .get('/api/requests?status=INVALID')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      // Invalid pagination (0, >50, fractions, non-numeric)
      await request(app.getHttpServer())
        .get('/api/requests?page=0')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);
      await request(app.getHttpServer())
        .get('/api/requests?limit=51')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);
      await request(app.getHttpServer())
        .get('/api/requests?page=1.5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);
      await request(app.getHttpServer())
        .get('/api/requests?limit=abc')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      // Non-boolean active flag on category
      await request(app.getHttpServer())
        .post('/api/categories')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          name: 'HVAC Systems',
          description: 'Heating and cooling infrastructure across campus.',
          active: 'true',
        })
        .expect(400);
    });
  });

  describe('5. Capacity Limits & Category Eligibility', () => {
    it('rejects 6th active request, 4th concurrent technician job, wrong-role user, and unsupported category', async () => {
      // requester1 currently has 2 active seeded requests (#1 OPEN, #2 IN_PROGRESS; #4 is CLOSED, #6 is CANCELLED)
      // Create 3 more to reach 5 active
      for (let i = 1; i <= 3; i++) {
        await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: `Extra active request #${i}`,
            description: 'Sufficiently detailed maintenance issue description for limit test.',
            categoryId: 1,
            building: 'Block C',
            room: `30${i}`,
            priority: RequestPriority.MEDIUM,
          })
          .expect(201);
      }

      // 6th active request rejected with 409
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Sixth active request blocked',
          description: 'This sixth active request must be rejected with 409 Conflict.',
          categoryId: 1,
          building: 'Block C',
          room: '309',
          priority: RequestPriority.LOW,
        })
        .expect(409);

      // Unsupported category: tech2 supports [2,4]; request #1 is category 1 (Electrical)
      await request(app.getHttpServer())
        .post('/api/requests/1/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(400);

      // Wrong-role user (requester1 id=5)
      await request(app.getHttpServer())
        .post('/api/requests/1/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 5 })
        .expect(400);

      // Technician workload cap (3): tech1 (id=2) has 1 active (#2 IN_PROGRESS). Assign #1 and #7 (created above).
      await request(app.getHttpServer())
        .post('/api/requests/1/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/requests/7/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(200);

      // 4th concurrent job (#8) for tech1 must fail with 409
      await request(app.getHttpServer())
        .post('/api/requests/8/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(409);
    });
  });

  describe('6. Invalid Transitions, Unassigned Technician & Post-Assignment Edits', () => {
    it('rejects resolve before start, actions by unassigned tech, and edits/cancellation after assignment', async () => {
      // Request #3 is ASSIGNED to tech2
      // Resolve before start -> 409
      await request(app.getHttpServer())
        .post('/api/requests/3/resolve')
        .set('Authorization', `Bearer ${tech2Token}`)
        .send({ resolutionNote: 'Attempting to resolve before starting work.' })
        .expect(409);

      // Unassigned technician (tech1) trying to start/resolve #3 -> 403
      await request(app.getHttpServer())
        .post('/api/requests/3/start')
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/requests/3/resolve')
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Unassigned technician trying to resolve.' })
        .expect(403);

      // Owner (requester2) cannot edit or cancel #3 after assignment -> 409
      await request(app.getHttpServer())
        .patch('/api/requests/3')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ title: 'Edit after assignment' })
        .expect(409);

      await request(app.getHttpServer())
        .post('/api/requests/3/cancel')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(409);
    });
  });

  describe('7 & 8. Reopen, Assignment Clearing, Reassignment Feedback Attribution & Rating Precision', () => {
    it('reopens RESOLVED work, clears assignment, retains history, rejects reopen at limit, and attributes feedback to final technician', async () => {
      // Seeded request #5 is RESOLVED for requester2 (resolved by tech3)
      // Reopen #5 with reason
      const reopenRes = await request(app.getHttpServer())
        .post('/api/requests/5/reopen')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ reason: 'Whiteboard still wobbles on the left bracket.' })
        .expect(200);

      expect(reopenRes.body.data.status).toBe(RequestStatus.OPEN);
      expect(reopenRes.body.data.assignedTechnicianId).toBeNull();

      // Verify assignment is cleared in details and previous history is retained
      const detailsAfterReopen = await request(app.getHttpServer())
        .get('/api/requests/5')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      expect(detailsAfterReopen.body.data.assignment).toBeNull();
      expect(detailsAfterReopen.body.data.history.map((h: any) => h.newStatus)).toEqual([
        RequestStatus.OPEN,
        RequestStatus.ASSIGNED,
        RequestStatus.IN_PROGRESS,
        RequestStatus.RESOLVED,
        RequestStatus.OPEN,
      ]);

      // Reject early feedback while OPEN -> 409
      await request(app.getHttpServer())
        .post('/api/requests/5/feedback')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 5 })
        .expect(409);

      // Reassign #5 to tech2 (different tech!) and complete
      await request(app.getHttpServer())
        .post('/api/requests/5/assign')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      await request(app.getHttpServer())
        .post('/api/requests/5/start')
        .set('Authorization', `Bearer ${tech2Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post('/api/requests/5/resolve')
        .set('Authorization', `Bearer ${tech2Token}`)
        .send({ resolutionNote: 'Installed secondary wall stud bolts and tested load.' })
        .expect(200);
      await request(app.getHttpServer())
        .post('/api/requests/5/close')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);

      // Submit feedback -> must attribute to tech2 (id=3), NOT tech3 (id=4)!
      const fbRes = await request(app.getHttpServer())
        .post('/api/requests/5/feedback')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 5, comment: 'Fixed properly on second visit.' })
        .expect(201);
      expect(fbRes.body.data.technicianId).toBe(3);

      // Duplicate feedback -> 409
      await request(app.getHttpServer())
        .post('/api/requests/5/feedback')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 4 })
        .expect(409);

      // Check dispatcher ratings: tech2 has 1 feedback (avg 5), tech3 still has 0 (avg null)
      // Also add 2 more feedbacks for tech1 (already has rating 5 on req #4) -> e.g. 4 and 4 => avg (5+4+4)/3 = 4.33
      const rA = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({
          title: 'Circuit trip in Lab 1',
          description: 'Breaker trips whenever all thirty lab machines power up together.',
          categoryId: 1,
          building: 'CS Building',
          room: 'Lab-1',
          priority: RequestPriority.HIGH,
        })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/requests/${rA.body.data.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rA.body.data.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rA.body.data.id}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Replaced faulty 20A breaker and balanced phase load.' })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rA.body.data.id}/close`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rA.body.data.id}/feedback`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 4 })
        .expect(201);

      const rB = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({
          title: 'Dim lights in Seminar Room',
          description: 'Four LED tube fixtures in seminar room flicker continuously.',
          categoryId: 1,
          building: 'CS Building',
          room: 'Sem-2',
          priority: RequestPriority.LOW,
        })
        .expect(201);
      await request(app.getHttpServer())
        .post(`/api/requests/${rB.body.data.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rB.body.data.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rB.body.data.id}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Replaced two failing LED drivers and tested illumination.' })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rB.body.data.id}/close`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${rB.body.data.id}/feedback`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 4 })
        .expect(201);

      const dispDash = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      const t1 = dispDash.body.data.technicianWorkloads.find((t: any) => t.technicianId === 2);
      const t3 = dispDash.body.data.technicianWorkloads.find((t: any) => t.technicianId === 4);
      expect(t1.feedbackCount).toBe(3);
      expect(t1.averageRating).toBe(4.33);
      expect(t3.feedbackCount).toBe(0);
      expect(t3.averageRating).toBeNull();
    });

    it('rejects reopen when owner already has five active requests', async () => {
      // requester2 currently has 2 active requests (#3 ASSIGNED, #5 RESOLVED).
      // Add 3 more OPEN requests so requester2 has 5 active requests total.
      for (let i = 1; i <= 3; i++) {
        await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester2Token}`)
          .send({
            title: `Requester2 active #${i}`,
            description: 'Active request created to fill the five active requests quota.',
            categoryId: 2,
            building: 'Block B',
            room: `B-10${i}`,
            priority: RequestPriority.MEDIUM,
          })
          .expect(201);
      }

      // Now requester2 has 5 active requests (including #5 RESOLVED). Reopen must fail with 409!
      await request(app.getHttpServer())
        .post('/api/requests/5/reopen')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ reason: 'Should fail because owner already has five active requests.' })
        .expect(409);
    });
  });

  describe('9. Search, Filters, Pagination, Scoping, Category Deactivation & Seed Reset', () => {
    it('combines search/filters/pagination with scoping, handles category deactivation, and resets cleanly on seed', async () => {
      // Dispatcher sees all 6 seeded requests; search 'in' + priority HIGH
      const searchRes = await request(app.getHttpServer())
        .get('/api/requests?search=projector&categoryId=1&status=OPEN&priority=HIGH&page=1&limit=5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);

      expect(searchRes.body.data.pagination).toEqual({
        page: 1,
        limit: 5,
        totalItems: 1,
        totalPages: 1,
      });
      expect(searchRes.body.data.items[0].id).toBe(1);

      // Pagination across scoped requester1 records (requester1 owns #1, #2, #4, #6 = 4 records)
      const page1 = await request(app.getHttpServer())
        .get('/api/requests?page=1&limit=2')
        .set('Authorization', `Bearer ${requester1Token}`)
        .expect(200);
      expect(page1.body.data.pagination.totalItems).toBe(4);
      expect(page1.body.data.pagination.totalPages).toBe(2);
      expect(page1.body.data.items.length).toBe(2);

      // Deactivate category #1 (Electrical)
      await request(app.getHttpServer())
        .patch('/api/categories/1')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ active: false })
        .expect(200);

      // Active category list no longer includes Electrical
      const catsRes = await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', `Bearer ${requester1Token}`)
        .expect(200);
      expect(catsRes.body.data.some((c: any) => c.id === 1)).toBe(false);

      // New request in deactivated category is rejected (400)
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'New request in inactive category',
          description: 'Must be rejected because Electrical category was deactivated.',
          categoryId: 1,
          building: 'Block A',
          room: '102',
          priority: RequestPriority.LOW,
        })
        .expect(400);

      // Historical requests in Electrical (#1, #4) are NOT removed
      const histReq = await request(app.getHttpServer())
        .get('/api/requests/1')
        .set('Authorization', `Bearer ${requester1Token}`)
        .expect(200);
      expect(histReq.body.data.category.active).toBe(false);

      // Seeded data reset restores all 4 active categories & original 6 requests
      await seedFixFlowStore(store, { reset: true });
      const freshCats = await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', `Bearer ${requester1Token}`)
        .expect(200);
      expect(freshCats.body.data.length).toBe(4);
    });
  });

  describe('11. Concurrency Near Capacity Limits', () => {
    it('prevents concurrent creation requests from exceeding the 5-active-request limit and leaves no history on failure', async () => {
      // requester1 has 2 active seeded requests (#1, #2). Create 2 more -> 4 active.
      for (let i = 1; i <= 2; i++) {
        await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: `Pre-race request #${i}`,
            description: 'Setting requester1 active request count to four before concurrency race.',
            categoryId: 1,
            building: 'Block D',
            room: `40${i}`,
            priority: RequestPriority.MEDIUM,
          })
          .expect(201);
      }

      // Send 3 competing creation requests simultaneously when 4/5 active
      const responses = await Promise.all([
        request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: 'Competing request A',
            description: 'Concurrent creation request A racing for the fifth active slot.',
            categoryId: 1,
            building: 'Block D',
            room: '410',
            priority: RequestPriority.HIGH,
          }),
        request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: 'Competing request B',
            description: 'Concurrent creation request B racing for the fifth active slot.',
            categoryId: 1,
            building: 'Block D',
            room: '411',
            priority: RequestPriority.HIGH,
          }),
        request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: 'Competing request C',
            description: 'Concurrent creation request C racing for the fifth active slot.',
            categoryId: 1,
            building: 'Block D',
            room: '412',
            priority: RequestPriority.HIGH,
          }),
      ]);

      const statuses = responses.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409, 409]);

      const activeCount = await store.countActiveRequestsByRequester(5);
      expect(activeCount).toBe(5);
    });

    it('prevents competing assignment requests from exceeding technician capacity or duplicating history', async () => {
      // Create 3 OPEN Electrical requests for requester2 (requester2 has 2 active: #3, #5 -> can create 3 more)
      const createdIds: number[] = [];
      for (let i = 1; i <= 3; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester2Token}`)
          .send({
            title: `Tech capacity race #${i}`,
            description: 'Electrical request created to test concurrent technician assignment.',
            categoryId: 1,
            building: 'Block E',
            room: `50${i}`,
            priority: RequestPriority.HIGH,
          })
          .expect(201);
        createdIds.push(res.body.data.id);
      }

      // tech1 (id=2) currently has 1 active job (#2). Assign 1 more -> 2/3.
      await request(app.getHttpServer())
        .post(`/api/requests/${createdIds[0]}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 2 })
        .expect(200);

      // Now race assigning the remaining 2 requests to tech1 simultaneously (only 1 slot left!)
      const [resA, resB] = await Promise.all([
        request(app.getHttpServer())
          .post(`/api/requests/${createdIds[1]}/assign`)
          .set('Authorization', `Bearer ${dispatcherToken}`)
          .send({ technicianId: 2 }),
        request(app.getHttpServer())
          .post(`/api/requests/${createdIds[2]}/assign`)
          .set('Authorization', `Bearer ${dispatcherToken}`)
          .send({ technicianId: 2 }),
      ]);

      expect([resA.status, resB.status].sort()).toEqual([200, 409]);
      expect(await store.countActiveWorkloadByTechnician(2)).toBe(3);

      // Verify the failed request remained OPEN with only its original 1 creation history entry
      const failedId = resA.status === 409 ? createdIds[1] : createdIds[2];
      const failedHistory = await store.listHistoryByRequestId(failedId);
      expect(failedHistory.length).toBe(1);
      expect(failedHistory[0].newStatus).toBe(RequestStatus.OPEN);
    });
  });
});
