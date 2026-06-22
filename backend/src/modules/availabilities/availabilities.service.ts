import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { publicUserSelect } from '../../prisma/selects';
import { AvailabilityRepeatType } from '../../constants/enums';

interface CreateAvailabilityDto {
  interviewerId: number;
  startAt: string;
  endAt: string;
  repeatType?: AvailabilityRepeatType;
  repeatEndAt?: string;
  note?: string;
}

interface UpdateAvailabilityDto {
  startAt?: string;
  endAt?: string;
  repeatType?: AvailabilityRepeatType;
  repeatEndAt?: string;
  note?: string;
}

interface TimeSlot {
  startAt: Date;
  endAt: Date;
}

@Injectable()
export class AvailabilitiesService {
  constructor(private prisma: PrismaService) {}

  async findAll(interviewerId?: number, startDate?: string, endDate?: string) {
    const where: any = {};
    if (interviewerId) where.interviewerId = Number(interviewerId);
    if (startDate) {
      where.startAt = { gte: new Date(startDate) };
    }
    if (endDate) {
      where.endAt = { ...where.endAt, lte: new Date(endDate) };
    }
    return this.prisma.interviewerAvailability.findMany({
      where,
      include: { interviewer: { select: publicUserSelect } },
      orderBy: [{ interviewerId: 'asc' }, { startAt: 'asc' }],
    });
  }

  async findOne(id: number) {
    const availability = await this.prisma.interviewerAvailability.findUnique({
      where: { id },
      include: { interviewer: { select: publicUserSelect } },
    });
    if (!availability) throw new NotFoundException('Availability not found');
    return availability;
  }

  async create(data: CreateAvailabilityDto) {
    const startAt = new Date(data.startAt);
    const endAt = new Date(data.endAt);

    if (endAt <= startAt) {
      throw new BadRequestException('结束时间必须晚于开始时间');
    }

    const repeatType = data.repeatType || AvailabilityRepeatType.NONE;
    const repeatEndAt = data.repeatEndAt ? new Date(data.repeatEndAt) : undefined;

    if (repeatType !== AvailabilityRepeatType.NONE && !repeatEndAt) {
      throw new BadRequestException('重复类型需要设置重复结束时间');
    }

    if (repeatEndAt && repeatEndAt <= endAt) {
      throw new BadRequestException('重复结束时间必须晚于单次结束时间');
    }

    return this.prisma.interviewerAvailability.create({
      data: {
        interviewerId: Number(data.interviewerId),
        startAt,
        endAt,
        repeatType,
        repeatEndAt,
        note: data.note,
      },
      include: { interviewer: { select: publicUserSelect } },
    });
  }

  async update(id: number, data: UpdateAvailabilityDto) {
    const current = await this.prisma.interviewerAvailability.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Availability not found');

    const updateData: any = {};
    if (data.startAt !== undefined) updateData.startAt = new Date(data.startAt);
    if (data.endAt !== undefined) updateData.endAt = new Date(data.endAt);
    if (data.repeatType !== undefined) updateData.repeatType = data.repeatType;
    if (data.repeatEndAt !== undefined) updateData.repeatEndAt = data.repeatEndAt ? new Date(data.repeatEndAt) : null;
    if (data.note !== undefined) updateData.note = data.note;

    if (updateData.startAt && updateData.endAt) {
      if (updateData.endAt <= updateData.startAt) {
        throw new BadRequestException('结束时间必须晚于开始时间');
      }
    } else if (updateData.startAt && !updateData.endAt) {
      if (current.endAt <= updateData.startAt) {
        throw new BadRequestException('结束时间必须晚于开始时间');
      }
    } else if (!updateData.startAt && updateData.endAt) {
      if (updateData.endAt <= current.startAt) {
        throw new BadRequestException('结束时间必须晚于开始时间');
      }
    }

    return this.prisma.interviewerAvailability.update({
      where: { id },
      data: updateData,
      include: { interviewer: { select: publicUserSelect } },
    });
  }

  async remove(id: number) {
    const current = await this.prisma.interviewerAvailability.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Availability not found');
    return this.prisma.interviewerAvailability.delete({ where: { id } });
  }

  private expandRepeatedSlots(
    availability: any,
    rangeStart: Date,
    rangeEnd: Date
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const baseStart = availability.startAt;
    const baseEnd = availability.endAt;
    const durationMs = baseEnd.getTime() - baseStart.getTime();
    const repeatEnd = availability.repeatEndAt || rangeEnd;

    if (availability.repeatType === AvailabilityRepeatType.NONE) {
      if (baseEnd >= rangeStart && baseStart <= rangeEnd) {
        slots.push({ startAt: baseStart, endAt: baseEnd });
      }
      return slots;
    }

    const dayMs = 24 * 60 * 60 * 1000;
    let cursor = new Date(baseStart);

    while (cursor <= repeatEnd && cursor <= rangeEnd) {
      const slotStart = cursor;
      const slotEnd = new Date(cursor.getTime() + durationMs);

      if (availability.repeatType === AvailabilityRepeatType.WEEKLY) {
        if (slotStart.getDay() === baseStart.getDay()) {
          if (slotEnd >= rangeStart && slotStart <= rangeEnd) {
            slots.push({ startAt: slotStart, endAt: slotEnd });
          }
        }
        cursor = new Date(cursor.getTime() + dayMs);
      } else {
        if (slotEnd >= rangeStart && slotStart <= rangeEnd) {
          slots.push({ startAt: slotStart, endAt: slotEnd });
        }
        cursor = new Date(cursor.getTime() + dayMs);
      }
    }

    return slots;
  }

  async getFreeSlots(
    interviewerId: number,
    rangeStartStr: string,
    rangeEndStr: string,
    durationMinutes: number = 60,
    excludeInterviewId?: number
  ): Promise<TimeSlot[]> {
    const rangeStart = new Date(rangeStartStr);
    const rangeEnd = new Date(rangeEndStr);
    const durationMs = durationMinutes * 60 * 1000;

    if (rangeEnd <= rangeStart) {
      throw new BadRequestException('查询结束时间必须晚于开始时间');
    }

    const availabilities = await this.prisma.interviewerAvailability.findMany({
      where: {
        interviewerId: Number(interviewerId),
        startAt: { lte: rangeEnd },
        OR: [
          { repeatEndAt: { gte: rangeStart } },
          { endAt: { gte: rangeStart } },
        ],
      },
    });

    let availableSlots: TimeSlot[] = [];
    for (const av of availabilities) {
      const slots = this.expandRepeatedSlots(av, rangeStart, rangeEnd);
      availableSlots = availableSlots.concat(slots);
    }

    const interviewsWhere: any = {
      interviewerId: Number(interviewerId),
      scheduledAt: { lte: rangeEnd },
    };
    if (excludeInterviewId) {
      interviewsWhere.NOT = { id: Number(excludeInterviewId) };
    }
    const interviews = await this.prisma.interview.findMany({ where: interviewsWhere });

    const occupiedSlots: TimeSlot[] = interviews.map((i) => ({
      startAt: i.scheduledAt,
      endAt: new Date(i.scheduledAt.getTime() + i.duration * 60 * 1000),
    }));

    let freeSlots: TimeSlot[] = [];
    for (const as of availableSlots) {
      let current = new Date(Math.max(as.startAt.getTime(), rangeStart.getTime()));
      const availEnd = new Date(Math.min(as.endAt.getTime(), rangeEnd.getTime()));

      let conflicts = occupiedSlots.filter(
        (os) => os.endAt > current && os.startAt < availEnd
      );
      conflicts.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

      for (const conflict of conflicts) {
        if (current.getTime() + durationMs <= conflict.startAt.getTime()) {
          freeSlots.push({ startAt: new Date(current), endAt: new Date(conflict.startAt) });
        }
        current = new Date(Math.max(current.getTime(), conflict.endAt.getTime()));
      }

      if (current.getTime() + durationMs <= availEnd.getTime()) {
        freeSlots.push({ startAt: new Date(current), endAt: new Date(availEnd) });
      }
    }

    freeSlots = freeSlots.filter((slot) => {
      const slotDuration = slot.endAt.getTime() - slot.startAt.getTime();
      return slotDuration >= durationMs;
    });

    freeSlots.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

    const result: TimeSlot[] = [];
    const slotInterval = 30 * 60 * 1000;
    for (const slot of freeSlots) {
      let cursor = new Date(slot.startAt);
      while (cursor.getTime() + durationMs <= slot.endAt.getTime()) {
        result.push({
          startAt: new Date(cursor),
          endAt: new Date(cursor.getTime() + durationMs),
        });
        cursor = new Date(cursor.getTime() + slotInterval);
      }
    }

    return result;
  }

  async checkConflict(
    interviewerId: number,
    scheduledAtStr: string,
    durationMinutes: number,
    excludeInterviewId?: number
  ): Promise<{ hasConflict: boolean; reason?: string }> {
    const scheduledAt = new Date(scheduledAtStr);
    const endAt = new Date(scheduledAt.getTime() + durationMinutes * 60 * 1000);

    const freeSlots = await this.getFreeSlots(
      interviewerId,
      scheduledAt.toISOString(),
      endAt.toISOString(),
      durationMinutes,
      excludeInterviewId
    );

    const isFree = freeSlots.some(
      (slot) => slot.startAt.getTime() <= scheduledAt.getTime() && slot.endAt.getTime() >= endAt.getTime()
    );

    if (!isFree) {
      const where: any = {
        interviewerId: Number(interviewerId),
        scheduledAt: { lt: endAt },
      };
      if (excludeInterviewId) {
        where.NOT = { id: Number(excludeInterviewId) };
      }
      const overlapping = await this.prisma.interview.findMany({
        where: {
          ...where,
          AND: {
            scheduledAt: {
              gte: new Date(scheduledAt.getTime() - 24 * 60 * 60 * 1000),
            },
          },
        },
      });

      const hasConflictInterview = overlapping.some((i) => {
        const iEnd = new Date(i.scheduledAt.getTime() + i.duration * 60 * 1000);
        return i.scheduledAt < endAt && iEnd > scheduledAt;
      });

      if (hasConflictInterview) {
        return { hasConflict: true, reason: '该时段与已有面试安排冲突' };
      }

      return { hasConflict: true, reason: '该时段不在面试官可预约范围内' };
    }

    return { hasConflict: false };
  }
}
