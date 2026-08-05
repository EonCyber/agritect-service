import { Test, TestingModule } from '@nestjs/testing';
import {
  CreateCropCommandHandler,
  CROP_REPOSITORY,
} from '../../../../src/modules/rural-producer/app/commands/create-crop.handler';
import { PROCESS_REPOSITORY } from '../../../../src/modules/rural-producer/app/commands/create-rural-producer.handler';
import { CreateCropCommand } from '../../../../src/modules/rural-producer/app/commands/interfaces/create-crop.command';
import { Crop } from '../../../../src/modules/rural-producer/domain/entities/crop';
import { DuplicateCropNameError } from '../../../../src/modules/rural-producer/domain/errors/duplicate-crop-name.error';
import { InvalidCropNameError } from '../../../../src/modules/rural-producer/domain/errors/invalid-crop-name.error';

describe('CreateCropCommandHandler', () => {
  let handler: CreateCropCommandHandler;
  const mockCropRepository = {
    save: jest.fn(),
    findById: jest.fn(),
    list: jest.fn(),
    delete: jest.fn(),
  };
  const mockProcessRepository = {
    save: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn(),
    update: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockProcessRepository.save.mockResolvedValue(undefined);
    mockProcessRepository.update.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateCropCommandHandler,
        { provide: CROP_REPOSITORY, useValue: mockCropRepository },
        { provide: PROCESS_REPOSITORY, useValue: mockProcessRepository },
      ],
    }).compile();

    handler = module.get(CreateCropCommandHandler);
  });

  it('should save a new Crop with generated ID', async () => {
    mockCropRepository.save.mockResolvedValue(undefined);

    const result = await handler.execute(new CreateCropCommand('Soja'));

    expect(mockCropRepository.save).toHaveBeenCalledTimes(1);
    const saved: Crop = mockCropRepository.save.mock.calls[0][0];
    expect(saved).toBeInstanceOf(Crop);
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved.name).toBe('Soja');
    expect(result.processId).toBeDefined();
    expect(result.status).toBe('COMPLETED');
  });

  it('should trim crop name before saving', async () => {
    mockCropRepository.save.mockResolvedValue(undefined);

    await handler.execute(new CreateCropCommand('  Milho  '));

    const saved: Crop = mockCropRepository.save.mock.calls[0][0];
    expect(saved.name).toBe('Milho');
  });

  it('should throw InvalidCropNameError when name is too short', async () => {
    await expect(handler.execute(new CreateCropCommand('A'))).rejects.toThrow(
      InvalidCropNameError,
    );
    expect(mockCropRepository.save).not.toHaveBeenCalled();
  });

  it('should propagate DuplicateCropNameError from repository', async () => {
    mockCropRepository.save.mockRejectedValue(new DuplicateCropNameError('Soja'));

    await expect(handler.execute(new CreateCropCommand('Soja'))).rejects.toThrow(
      DuplicateCropNameError,
    );
  });

  it('should mark process as FAILED when repository throws', async () => {
    mockCropRepository.save.mockRejectedValue(new Error('DB error'));

    await expect(handler.execute(new CreateCropCommand('Soja'))).rejects.toThrow('DB error');
    expect(mockProcessRepository.update).toHaveBeenCalled();
  });
});
