import { ArgumentMetadata, Logger, ValidationPipe } from '@nestjs/common';

export class FixFlowValidationPipe extends ValidationPipe {
  private readonly lifecycleLogger = new Logger('Lifecycle');

  constructor() {
    super({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
    });
  }

  override async transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    const isInstrumentedDto = metadata.metatype?.name === 'CreateRequestDto';
    if (isInstrumentedDto) {
      this.lifecycleLogger.log(
        `[Pipe:ValidationPipe] Transforming and validating ${metadata.metatype?.name}`,
      );
    }

    try {
      const result = await super.transform(value, metadata);
      if (isInstrumentedDto) {
        this.lifecycleLogger.log(
          `[Pipe:ValidationPipe] Passed ${metadata.metatype?.name}`,
        );
      }
      return result;
    } catch (err) {
      if (isInstrumentedDto) {
        this.lifecycleLogger.warn(
          `[Pipe:ValidationPipe] Rejected 400 on ${metadata.metatype?.name}`,
        );
      }
      throw err;
    }
  }
}
