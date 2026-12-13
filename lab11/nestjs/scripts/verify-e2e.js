const path = require('path');
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/app.module');
const { HttpExceptionFilter } = require('../dist/common/filters/http-exception.filter');
const { LoggingInterceptor } = require('../dist/common/interceptors/logging.interceptor');
const { TransformInterceptor } = require('../dist/common/interceptors/transform.interceptor');
const { runTests } = require('./ecommerce-client');

async function main() {
  const pipePath = '\\\\.\\pipe\\nestjs-ecommerce-db-test-' + Date.now();
  process.env.PIPE_PATH = pipePath;

  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  await app.listen(pipePath);
  console.log(`[verify-e2e] NestJS + TypeORM app listening on ${pipePath}`);

  try {
    await runTests();
    console.log('[verify-e2e] All CRUD, validation, guard, filter, and DB transaction tests PASSED.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('[verify-e2e] FAILED:', err);
  process.exit(1);
});
