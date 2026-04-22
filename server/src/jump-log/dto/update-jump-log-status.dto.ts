import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { JumpLogStatus } from '@prisma/client';

export class UpdateJumpLogStatusDto {
  @IsEnum(JumpLogStatus)
  @IsNotEmpty()
  status: JumpLogStatus;

  @IsOptional()
  @IsString()
  signature_payload?: string;

  @IsOptional()
  @IsString()
  signer_uspa_number?: string;

  @IsOptional()
  @IsString()
  signer_id?: string;

  @IsOptional()
  @IsString()
  payload_hash?: string;
}
