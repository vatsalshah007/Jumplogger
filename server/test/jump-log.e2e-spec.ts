import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JumpLogStatus } from '@prisma/client';

describe('JumpLogController (e2e)', () => {
  let app: INestApplication;
  
  const mockPrismaService = {
    jumpLog: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    signature: {
      create: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback(mockPrismaService)),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('/jump-logs (POST) - Create a new draft log', async () => {
    mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce(null);
    mockPrismaService.jumpLog.create.mockResolvedValueOnce({ id: '1', status: 'DRAFT' });

    return request(app.getHttpServer())
      .post('/jump-logs')
      .send({
        sync_id: 'sync-123',
        owner_id: '00000000-0000-0000-0000-000000000001',
        date: '2023-01-01T00:00:00Z',
        location: 'Skydive Paraclete XP',
        exit_altitude: 13500,
        freefall_time: 60,
        equipment: 'Vector 3 150',
      })
      .expect(201)
      .expect({ id: '1', status: 'DRAFT' });
  });

  it('/jump-logs/:id/status (PATCH) - Sign a draft log', async () => {
    mockPrismaService.jumpLog.findUnique.mockResolvedValueOnce({ id: '1', status: JumpLogStatus.DRAFT });
    mockPrismaService.signature.create.mockResolvedValueOnce({});
    mockPrismaService.jumpLog.update.mockResolvedValueOnce({ id: '1', status: JumpLogStatus.SIGNED });

    return request(app.getHttpServer())
      .patch('/jump-logs/1/status')
      .send({
        status: 'SIGNED',
        signature_payload: 'sig_base64',
        signer_uspa_number: 'USPA-123',
        signer_id: '00000000-0000-0000-0000-000000000002',
        payload_hash: 'hash-abc',
      })
      .expect(200)
      .expect({ id: '1', status: 'SIGNED' });
  });
});
