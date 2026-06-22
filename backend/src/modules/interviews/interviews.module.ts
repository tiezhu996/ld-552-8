import { Module } from '@nestjs/common';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AvailabilitiesModule } from '../availabilities/availabilities.module';
@Module({ imports: [AvailabilitiesModule], controllers: [InterviewsController], providers: [InterviewsService, PrismaService] })
export class InterviewsModule {}
