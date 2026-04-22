import { IsString, IsNotEmpty, IsInt, IsOptional, IsDateString, IsUUID } from 'class-validator';

export class CreateJumpLogDto {
  @IsString()
  @IsNotEmpty()
  sync_id: string;

  @IsDateString()
  date: string;

  @IsString()
  @IsNotEmpty()
  location: string;

  @IsInt()
  exit_altitude: number;

  @IsInt()
  freefall_time: number;

  @IsString()
  @IsNotEmpty()
  equipment: string;

  @IsOptional()
  @IsString()
  video_url?: string;

  @IsUUID()
  @IsNotEmpty()
  owner_id: string;
}
