import { Module } from '@nestjs/common';
import { JumpLogService } from './jump-log.service';
import { JumpLogController } from './jump-log.controller';

@Module({
  controllers: [JumpLogController],
  providers: [JumpLogService],
})
export class JumpLogModule {}
