import { Test, TestingModule } from '@nestjs/testing';
import { JumpLogService } from './jump-log.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { JumpLogStatus } from '@prisma/client';

describe('JumpLogService', () => {
  let service: JumpLogService;
  let prisma: PrismaService;

  const mockPrismaService = {
    jumpLog: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    signature: {
      create: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JumpLogService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<JumpLogService>(JumpLogService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should throw ConflictException on duplicate sync_id', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: '1' });
      await expect(service.create({ sync_id: 'sync-1', owner_id: 'u1', date: '2023-01-01', location: 'L1', exit_altitude: 10000, freefall_time: 40, equipment: 'test' })).rejects.toThrow(ConflictException);
    });

    it('should create jump log successfully', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce(null);
      mockPrismaService.jumpLog.create.mockResolvedValueOnce({ id: '1', status: 'DRAFT' });
      const res = await service.create({ sync_id: 'sync-1', owner_id: 'u1', date: '2023-01-01', location: 'L1', exit_altitude: 10000, freefall_time: 40, equipment: 'test' });
      expect(res).toEqual({ id: '1', status: 'DRAFT' });
    });
  });

  describe('State Machine Transitions', () => {
    it('should allow DRAFT -> SIGNED with valid signature details', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: 'JL1', status: JumpLogStatus.DRAFT });
      mockPrismaService.signature.create.mockResolvedValueOnce({});
      mockPrismaService.jumpLog.update.mockResolvedValueOnce({ status: JumpLogStatus.SIGNED });

      await service.updateStatus('JL1', { status: JumpLogStatus.SIGNED, signature_payload: 'xxx', signer_uspa_number: '123', signer_id: 'SU1', payload_hash: 'hash' });
      expect(mockPrismaService.signature.create).toHaveBeenCalled();
      expect(mockPrismaService.jumpLog.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: JumpLogStatus.SIGNED, payload_hash: 'hash' } }));
    });

    it('should throw BadRequestException if signing without payload', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: 'JL1', status: JumpLogStatus.DRAFT });
      await expect(service.updateStatus('JL1', { status: JumpLogStatus.SIGNED })).rejects.toThrow(BadRequestException);
    });

    it('should revert to DRAFT when updating general info while SIGNED and delete signatures', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: 'JL1', status: JumpLogStatus.SIGNED, signature: { id: 'sig1' } });
      await service.updateGeneralInfo('JL1', { location: 'New Loc' });
      expect(mockPrismaService.signature.delete).toHaveBeenCalledWith({ where: { jump_log_id: 'JL1' } });
      expect(mockPrismaService.jumpLog.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: JumpLogStatus.DRAFT, payload_hash: null, location: 'New Loc' }),
      }));
    });

    it('should block modifications when LOCKED', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: 'JL1', status: JumpLogStatus.LOCKED });
      await expect(service.updateGeneralInfo('JL1', { location: 'test' })).rejects.toThrow(BadRequestException);
    });

    it('should transition SIGNED -> LOCKED', async () => {
      mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: 'JL1', status: JumpLogStatus.SIGNED });
      mockPrismaService.jumpLog.update.mockResolvedValueOnce({ status: JumpLogStatus.LOCKED });

      await service.updateStatus('JL1', { status: JumpLogStatus.LOCKED });
      expect(mockPrismaService.jumpLog.update).toHaveBeenCalledWith(expect.objectContaining({
        data: { status: JumpLogStatus.LOCKED }
      }));
    });
  });
});
