import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { InstrumentLifecycle } from '../common/decorators/instrument-lifecycle.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RequestWithContext } from '../common/middleware/request-context.middleware';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { QueryRequestsDto } from './dto/query-requests.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  private readonly lifecycleLogger = new Logger('Lifecycle');

  constructor(private readonly requestsService: RequestsService) {}

  @Post()
  @Roles(Role.REQUESTER)
  @InstrumentLifecycle()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRequestDto,
    @Req() req: RequestWithContext,
  ) {
    this.lifecycleLogger.log(
      `[Controller:RequestsController.create] Executing service.create for userId=${user.id} (requestId=${req.requestId ?? 'n/a'})`,
    );
    return this.requestsService.create(user, dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryRequestsDto) {
    return this.requestsService.list(user, query);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  getDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.requestsService.getDetails(user, id);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.update(user, id, dto);
  }

  @Post(':id/cancel')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.requestsService.cancel(user, id);
  }

  @Post(':id/assign')
  @Roles(Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignRequestDto,
  ) {
    return this.requestsService.assign(user, id, dto);
  }

  @Post(':id/start')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.requestsService.start(user, id);
  }

  @Post(':id/resolve')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveRequestDto,
  ) {
    return this.requestsService.resolve(user, id, dto);
  }

  @Post(':id/close')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.requestsService.close(user, id);
  }

  @Post(':id/reopen')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  reopen(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReopenRequestDto,
  ) {
    return this.requestsService.reopen(user, id, dto);
  }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  submitFeedback(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateFeedbackDto,
  ) {
    return this.requestsService.submitFeedback(user, id, dto);
  }
}
