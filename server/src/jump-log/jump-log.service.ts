import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJumpLogDto } from './dto/create-jump-log.dto';
import { UpdateJumpLogStatusDto } from './dto/update-jump-log-status.dto';
import { UpdateJumpLogDto } from './dto/update-jump-log.dto';
import { JumpLogStatus } from '@prisma/client';

@Injectable()
export class JumpLogService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createJumpLogDto: CreateJumpLogDto) {
    // Offline sync conflicts resolution
    const existing = await this.prisma.jumpLog.findUnique({
      where: { sync_id: createJumpLogDto.sync_id },
    });
    if (existing) {
      throw new ConflictException('Jump log with this sync ID already exists');
    }

    return this.prisma.jumpLog.create({
      data: {
        ...createJumpLogDto,
        date: new Date(createJumpLogDto.date),
      },
    });
  }

  async findAll() {
    return this.prisma.jumpLog.findMany();
  }

  async findOne(id: string) {
    const jumpLog = await this.prisma.jumpLog.findUnique({
      where: { id },
      include: { signature: true },
    });
    if (!jumpLog) {
      throw new NotFoundException('Jump log not found');
    }
    return jumpLog;
  }

  async updateGeneralInfo(id: string, updateData: UpdateJumpLogDto) {
    return this.prisma.$transaction(async (tx) => {
      const jumpLog = await tx.jumpLog.findUnique({ 
        where: { id }, 
        include: { signature: true } 
      });

      if (!jumpLog) throw new NotFoundException('Jump log not found');

      if (jumpLog.status === JumpLogStatus.LOCKED) {
         throw new BadRequestException('Cannot modify a locked jump log');
      }

      const updatePayload: any = { ...updateData };
      if (updateData.date) updatePayload.date = new Date(updateData.date);

      // If an update occurs during SIGNED state, invalidate existing Signature and revert status to DRAFT.
      if (jumpLog.status === JumpLogStatus.SIGNED) {
        if (jumpLog.signature) {
          await tx.signature.delete({ where: { jump_log_id: id } });
        }
        updatePayload.status = JumpLogStatus.DRAFT;
        updatePayload.payload_hash = null;
      }

      return tx.jumpLog.update({
        where: { id },
        data: updatePayload,
      });
    });
  }

  async updateStatus(id: string, updateDto: UpdateJumpLogStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const jumpLog = await tx.jumpLog.findUnique({
        where: { id },
        include: { signature: true },
      });

      if (!jumpLog) {
        throw new NotFoundException('Jump log not found');
      }

      const currentState = jumpLog.status;
      const targetState = updateDto.status;

      // Rule: Can't modify LOCKED state
      if (currentState === JumpLogStatus.LOCKED) {
        throw new BadRequestException('Cannot modify a locked jump log');
      }

      // Rule: DRAFT -> SIGNED
      if (currentState === JumpLogStatus.DRAFT && targetState === JumpLogStatus.SIGNED) {
        if (!updateDto.signature_payload || !updateDto.signer_uspa_number || !updateDto.signer_id || !updateDto.payload_hash) {
          throw new BadRequestException('Signature details and payload hash are required to sign');
        }
        
        await tx.signature.create({
          data: {
            signature_payload: updateDto.signature_payload,
            signer_uspa_number: updateDto.signer_uspa_number,
            jump_log_id: id,
            signer_id: updateDto.signer_id,
          },
        });
        
        return tx.jumpLog.update({
          where: { id },
          data: { status: JumpLogStatus.SIGNED, payload_hash: updateDto.payload_hash },
        });
      }

      // Rule: SIGNED -> DRAFT (e.g., intentionally invalidating signature)
      if (currentState === JumpLogStatus.SIGNED && targetState === JumpLogStatus.DRAFT) {
        if (jumpLog.signature) {
          await tx.signature.delete({
            where: { jump_log_id: id },
          });
        }
        
        return tx.jumpLog.update({
          where: { id },
          data: { status: JumpLogStatus.DRAFT, payload_hash: null },
        });
      }

      // Rule: SIGNED -> LOCKED (finalize)
      if (currentState === JumpLogStatus.SIGNED && targetState === JumpLogStatus.LOCKED) {
        return tx.jumpLog.update({
          where: { id },
          data: { status: JumpLogStatus.LOCKED },
        });
      }

      // Any other state transition is invalid
      throw new BadRequestException(`Invalid state transition from ${currentState} to ${targetState}`);
    });
  }

  async remove(id: string) {
    const jumpLog = await this.prisma.jumpLog.findUnique({ where: { id } });
    if (!jumpLog) {
      throw new NotFoundException('Jump log not found');
    }
    
    if (jumpLog.status === JumpLogStatus.LOCKED) {
      throw new BadRequestException('Cannot delete a locked jump log');
    }

    return this.prisma.jumpLog.delete({ where: { id } });
  }
}
