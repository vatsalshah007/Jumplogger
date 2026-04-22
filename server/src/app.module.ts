import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { JumpLogModule } from './jump-log/jump-log.module';

@Module({
  imports: [PrismaModule, JumpLogModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
