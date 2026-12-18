import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMensagemEntity } from './chat-mensagem.entity';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ChatMensagemEntity])],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
