import { INestApplication, LoggerService } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DEMO_PASSWORD } from '../src/storage/seed-data';

class MemoryLogger implements LoggerService {
  public readonly entries: string[] = [];

  log(message: unknown, context?: string): void {
    this.entries.push(`[LOG] [${context ?? 'App'}] ${String(message)}`);
  }

  error(message: unknown, _trace?: string, context?: string): void {
    this.entries.push(`[ERROR] [${context ?? 'App'}] ${String(message)}`);
  }

  warn(message: unknown, context?: string): void {
    this.entries.push(`[WARN] [${context ?? 'App'}] ${String(message)}`);
  }
}

describe('Request Lifecycle Instrumentation Evidence', () => {
  let app: INestApplication;
  let logger: MemoryLogger;
  let requesterToken: string;

  beforeAll(async () => {
    logger = new MemoryLogger();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ logger });
    configureApp(app);
    await app.init();

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'requester1@fixflow.edu', password: DEMO_PASSWORD })
      .expect(200);
    requesterToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('records full lifecycle stages for 201 success, 401 auth failure, and 400 validation failure', async () => {
    // 1. Successful request (201)
    logger.entries.length = 0;
    const okRes = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({
        title: 'Broken smartboard touch sensor',
        description:
          'Interactive smartboard in Room 201 does not register stylus input after calibration.',
        categoryId: 3,
        building: 'Science Block',
        room: '201',
        priority: 'MEDIUM',
      })
      .expect(201);

    expect(okRes.headers['x-request-id']).toBeDefined();
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.requestId).toBe(okRes.headers['x-request-id']);
    const successLogs = [...logger.entries];

    expect(successLogs.some((l) => l.includes('[Middleware:RequestContextMiddleware] Enter'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Guard:JwtAuthGuard] Passed'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Guard:RolesGuard] Passed'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Interceptor:ResponseWrapInterceptor] Entry'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Pipe:ValidationPipe] Passed'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Controller:RequestsController.create]'))).toBe(true);
    expect(successLogs.some((l) => l.includes('[Interceptor:ResponseWrapInterceptor] Return'))).toBe(true);
    expect(successLogs.some((l) => l.includes('status=201'))).toBe(true);

    // 2. Authentication failure (401) - skips Interceptor, Pipes, Controller, Service
    logger.entries.length = 0;
    const unauthRes = await request(app.getHttpServer())
      .post('/api/requests')
      .send({
        title: 'Unauthorized request test',
        description: 'This request has no Authorization header and must fail at JwtAuthGuard.',
        categoryId: 1,
        building: 'Block A',
        room: '101',
        priority: 'LOW',
      })
      .expect(401);

    expect(unauthRes.headers['x-request-id']).toBeDefined();
    expect(unauthRes.body.success).toBeUndefined();
    const authFailLogs = [...logger.entries];

    expect(authFailLogs.some((l) => l.includes('[Middleware:RequestContextMiddleware] Enter'))).toBe(true);
    expect(authFailLogs.some((l) => l.includes('[Guard:JwtAuthGuard] Rejected 401'))).toBe(true);
    expect(authFailLogs.some((l) => l.includes('[Interceptor:ResponseWrapInterceptor]'))).toBe(false);
    expect(authFailLogs.some((l) => l.includes('[Pipe:ValidationPipe]'))).toBe(false);
    expect(authFailLogs.some((l) => l.includes('[Controller:RequestsController.create]'))).toBe(false);
    expect(authFailLogs.some((l) => l.includes('status=401'))).toBe(true);

    // 3. Validation failure (400) - passes Guards & Interceptor Entry, fails at Pipe, hits Interceptor Error
    logger.entries.length = 0;
    const badRes = await request(app.getHttpServer())
      .post('/api/requests')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({
        title: 'Bad',
        description: 'Too short',
        categoryId: 1,
        building: 'A',
        room: '1',
        priority: 'INVALID_ENUM',
      })
      .expect(400);

    expect(badRes.headers['x-request-id']).toBeDefined();
    expect(badRes.body.success).toBeUndefined();
    const valFailLogs = [...logger.entries];

    expect(valFailLogs.some((l) => l.includes('[Middleware:RequestContextMiddleware] Enter'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('[Guard:JwtAuthGuard] Passed'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('[Guard:RolesGuard] Passed'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('[Interceptor:ResponseWrapInterceptor] Entry'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('[Pipe:ValidationPipe] Rejected 400'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('[Controller:RequestsController.create]'))).toBe(false);
    expect(valFailLogs.some((l) => l.includes('[Interceptor:ResponseWrapInterceptor] Error caught status=400'))).toBe(true);
    expect(valFailLogs.some((l) => l.includes('status=400'))).toBe(true);
  });
});
