import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CreateCropCommand } from './interfaces/create-crop.command';
import type { CropRepositoryPort } from '../ports/crop-repository.port';
import type { ProcessRepositoryPort } from '../ports/process-repository.port';
import { Crop } from '../../domain/entities/crop';
import { CommandExecution } from '../../domain/entities/command-execution';
import type { CommandExecutionResult } from './create-rural-producer.handler';
import { PROCESS_REPOSITORY } from './create-rural-producer.handler';

export const CROP_REPOSITORY = 'CROP_REPOSITORY';

@CommandHandler(CreateCropCommand)
export class CreateCropCommandHandler
  implements ICommandHandler<CreateCropCommand, CommandExecutionResult>
{
  constructor(
    @Inject(CROP_REPOSITORY)
    private readonly cropRepository: CropRepositoryPort,
    @Inject(PROCESS_REPOSITORY)
    private readonly processRepository: ProcessRepositoryPort,
  ) {}

  async execute(command: CreateCropCommand): Promise<CommandExecutionResult> {
    const execution = new CommandExecution(randomUUID(), CreateCropCommand.name);
    await this.processRepository.save(execution);

    execution.markRunning();
    await this.processRepository.update(execution);

    try {
      const crop = new Crop(randomUUID(), command.name);
      await this.cropRepository.save(crop);
      execution.markCompleted();
    } catch (err) {
      execution.markFailed(err instanceof Error ? err.message : String(err));
      throw err;
    } finally {
      await this.processRepository.update(execution);
    }

    return { processId: execution.id, status: execution.status };
  }
}
