import { PartialType } from '@nestjs/mapped-types';
import { CreateJumpLogDto } from './create-jump-log.dto';

export class UpdateJumpLogDto extends PartialType(CreateJumpLogDto) {}
