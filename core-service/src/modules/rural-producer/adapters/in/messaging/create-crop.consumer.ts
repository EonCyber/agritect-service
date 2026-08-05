import { Controller } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AsyncApiSub } from 'nestjs-asyncapi';
import { CreateCropCommand } from '../../../app/commands/interfaces/create-crop.command';
import type { CommandExecutionResult } from '../../../app/commands/create-rural-producer.handler';
import { CreateCropPayloadDto } from './dtos';

@Controller()
export class CreateCropConsumer {
  constructor(private readonly commandBus: CommandBus) {}

  @AsyncApiSub({
    channel: 'rural-producer.crop.create',
    summary: 'Cria uma nova cultura agrícola no catálogo',
    message: {
      name: 'CreateCropPayload',
      payload: CreateCropPayloadDto,
    },
  })
  @MessagePattern('rural-producer.crop.create')
  execute(@Payload() payload: CreateCropPayloadDto): Promise<CommandExecutionResult> {
    return this.commandBus.execute(new CreateCropCommand(payload.name));
  }
}
