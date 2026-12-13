import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  // [PIPE] Global Validation Pipe for DTO validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // [FILTER] Global Exception Filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // [INTERCEPTOR] Global Interceptors (Logging & Transform Envelope)
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  const PORT = process.env.PORT || 3003;
  await app.listen(PORT);
  console.log(`NestJS E-Commerce Store running on http://localhost:${PORT}`);
}
bootstrap();
