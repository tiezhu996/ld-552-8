import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Roles } from '../../decorators/roles.decorator';
import { UserRole } from '../../constants/enums';
import { AvailabilitiesService } from './availabilities.service';

interface CreateAvailabilityDto {
  interviewerId: number;
  startAt: string;
  endAt: string;
  repeatType?: string;
  repeatEndAt?: string;
  note?: string;
}

interface UpdateAvailabilityDto {
  startAt?: string;
  endAt?: string;
  repeatType?: string;
  repeatEndAt?: string;
  note?: string;
}

@Controller('interviewer-availabilities')
export class AvailabilitiesController {
  constructor(private availabilities: AvailabilitiesService) {}

  @Get()
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  findAll(@Query() q: any, @Req() req: any) {
    let interviewerId: number | undefined = q.interviewerId ? Number(q.interviewerId) : undefined;
    if (req.user.role === UserRole.INTERVIEWER && !interviewerId) {
      interviewerId = req.user.id;
    }
    return this.availabilities.findAll(interviewerId, q.startDate, q.endDate);
  }

  @Get('free-slots')
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  getFreeSlots(@Query() q: any) {
    return this.availabilities.getFreeSlots(
      Number(q.interviewerId),
      q.rangeStart,
      q.rangeEnd,
      q.durationMinutes ? Number(q.durationMinutes) : 60,
      q.excludeInterviewId ? Number(q.excludeInterviewId) : undefined
    );
  }

  @Get('check-conflict')
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  checkConflict(@Query() q: any) {
    return this.availabilities.checkConflict(
      Number(q.interviewerId),
      q.scheduledAt,
      Number(q.durationMinutes),
      q.excludeInterviewId ? Number(q.excludeInterviewId) : undefined
    );
  }

  @Get(':id')
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.availabilities.findOne(+id);
  }

  @Post()
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  create(@Body() body: CreateAvailabilityDto, @Req() req: any) {
    let interviewerId: number = Number(body.interviewerId);
    if (req.user.role === UserRole.INTERVIEWER) {
      interviewerId = req.user.id;
    }
    return this.availabilities.create({ ...body, interviewerId });
  }

  @Patch(':id')
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.INTERVIEWER, UserRole.ADMIN)
  update(@Param('id') id: string, @Body() body: UpdateAvailabilityDto) {
    return this.availabilities.update(+id, body);
  }

  @Delete(':id')
  @Roles(UserRole.HR, UserRole.HIRING_MANAGER, UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.availabilities.remove(+id);
  }
}
