import { IsEnum, IsInt, IsPositive, IsString, Length, Max, Min } from 'class-validator';
import { Optional, ToInt, Trim } from '../common/decorators';
import { Priority, RequestStatus } from '../common/enums';

export class CreateRequestDto {
  @Trim() @IsString() @Length(5, 100) title: string;
  @Trim() @IsString() @Length(20, 1000) description: string;
  @IsInt() @IsPositive() categoryId: number;
  @Trim() @IsString() @Length(2, 80) building: string;
  @Trim() @IsString() @Length(1, 30) room: string;
  @IsEnum(Priority) priority: Priority;
}

/** Same rules as creation, but every field optional. Owner/status/assignment/etc. are not whitelisted -> 400. */
export class UpdateRequestDto {
  @Optional() @Trim() @IsString() @Length(5, 100) title?: string;
  @Optional() @Trim() @IsString() @Length(20, 1000) description?: string;
  @Optional() @IsInt() @IsPositive() categoryId?: number;
  @Optional() @Trim() @IsString() @Length(2, 80) building?: string;
  @Optional() @Trim() @IsString() @Length(1, 30) room?: string;
  @Optional() @IsEnum(Priority) priority?: Priority;
}

export class ListRequestsQueryDto {
  @Optional() @Trim() @IsString() @Length(1, 100) search?: string;
  @Optional() @ToInt() @IsInt() @IsPositive() categoryId?: number;
  @Optional() @IsEnum(RequestStatus) status?: RequestStatus;
  @Optional() @IsEnum(Priority) priority?: Priority;
  @ToInt() @Optional() @IsInt() @Min(1) page: number = 1;
  @ToInt() @Optional() @IsInt() @Min(1) @Max(50) limit: number = 10;
}

/** Optional note recorded in the audit history of start / cancel / close. */
export class ActionNoteDto {
  @Optional() @Trim() @IsString() @Length(1, 500) note?: string;
}
export class AssignDto {
  @IsInt() @IsPositive() technicianId: number;
}
export class ResolveDto {
  @Trim() @IsString() @Length(20, 1000) resolutionNote: string;
}
export class ReopenDto {
  @Trim() @IsString() @Length(10, 500) reason: string;
}
export class FeedbackDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @Optional() @Trim() @IsString() @Length(1, 500) comment?: string;
}
