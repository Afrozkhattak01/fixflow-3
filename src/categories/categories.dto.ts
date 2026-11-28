import { IsBoolean, IsString, Length } from 'class-validator';
import { Optional, Trim } from '../common/decorators';

export class CreateCategoryDto {
  @Trim() @IsString() @Length(3, 50) name: string;
  @Trim() @IsString() @Length(10, 300) description: string;
  @Optional() @IsBoolean() active?: boolean;
}

export class UpdateCategoryDto {
  @Optional() @Trim() @IsString() @Length(3, 50) name?: string;
  @Optional() @Trim() @IsString() @Length(10, 300) description?: string;
  @Optional() @IsBoolean() active?: boolean;
}
