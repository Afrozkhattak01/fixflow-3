import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators';
import { Role } from '../common/enums';
import { AuthUser } from '../common/http';
import { ParseIdPipe } from '../common/pipes';
import { trace } from '../common/trace';
import { FeedbackService } from './feedback.service';
import {
  ActionNoteDto, AssignDto, CreateRequestDto, FeedbackDto, ListRequestsQueryDto, ReopenDto, ResolveDto, UpdateRequestDto,
} from './requests.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService, private readonly feedback: FeedbackService) {}

  @Roles(Role.REQUESTER) @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRequestDto) {
    return this.requests.create(user, dto);
  }

  /** Instrumented route for the lifecycle demonstration. */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListRequestsQueryDto) {
    trace('5 controller', 'RequestsController.list');
    return this.requests.list(user, query);
  }

  @Get(':id')
  details(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.requests.details(user, id);
  }

  @Roles(Role.REQUESTER) @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: UpdateRequestDto) {
    return this.requests.update(user, id, dto);
  }

  @Roles(Role.REQUESTER) @Post(':id/cancel') @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ActionNoteDto) {
    return this.requests.cancel(user, id, dto);
  }

  @Roles(Role.DISPATCHER) @Post(':id/assign') @HttpCode(200)
  assign(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: AssignDto) {
    return this.requests.assign(user, id, dto);
  }

  @Roles(Role.TECHNICIAN) @Post(':id/start') @HttpCode(200)
  start(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ActionNoteDto) {
    return this.requests.start(user, id, dto);
  }

  @Roles(Role.TECHNICIAN) @Post(':id/resolve') @HttpCode(200)
  resolve(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ResolveDto) {
    return this.requests.resolve(user, id, dto);
  }

  @Roles(Role.REQUESTER) @Post(':id/close') @HttpCode(200)
  close(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ActionNoteDto) {
    return this.requests.close(user, id, dto);
  }

  @Roles(Role.REQUESTER) @Post(':id/reopen') @HttpCode(200)
  reopen(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: ReopenDto) {
    return this.requests.reopen(user, id, dto);
  }

  @Roles(Role.REQUESTER) @Post(':id/feedback')
  submitFeedback(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number, @Body() dto: FeedbackDto) {
    return this.feedback.submit(user, id, dto); // 201
  }
}
