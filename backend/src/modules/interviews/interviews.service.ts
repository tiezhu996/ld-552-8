import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { publicUserSelect } from '../../prisma/selects';
import { InterviewResult, ResumeStatus, UserRole } from '../../constants/enums';
import { AvailabilitiesService } from '../availabilities/availabilities.service';

interface CreateInterviewDto {
  resumeId: number;
  interviewerId: number;
  round: number;
  scheduledAt: string;
  duration: number;
  type: any;
  feedback?: string;
  score?: number;
  notes?: string;
}

interface UpdateInterviewDto {
  resumeId?: number;
  interviewerId?: number;
  round?: number;
  scheduledAt?: string;
  duration?: number;
  type?: any;
  feedback?: string;
  score?: number;
  result?: any;
  notes?: string;
}

@Injectable()
export class InterviewsService {
  constructor(
    private prisma: PrismaService,
    private availabilities: AvailabilitiesService
  ) {}

  findAll(q: any, req: any) {
    const where: any = { interviewerId: req.dataScope?.interviewerId, scheduledAt: {} };
    if (q.startDate) where.scheduledAt.gte = new Date(q.startDate);
    if (q.endDate) where.scheduledAt.lte = new Date(q.endDate);
    if (q.interviewerId && req.user.role !== UserRole.INTERVIEWER) where.interviewerId = Number(q.interviewerId);
    if (!Object.keys(where.scheduledAt).length) delete where.scheduledAt;
    return this.prisma.interview.findMany({ where, include: { resume: { include: { candidate: true, job: true } }, interviewer: { select: publicUserSelect } }, orderBy: { scheduledAt: 'asc' } });
  }

  async create(data: CreateInterviewDto) {
    const scheduledAt = new Date(data.scheduledAt);
    const durationMinutes = Number(data.duration);

    const conflict = await this.availabilities.checkConflict(
      Number(data.interviewerId),
      scheduledAt.toISOString(),
      durationMinutes
    );
    if (conflict.hasConflict) {
      throw new BadRequestException(conflict.reason || '面试时间冲突');
    }

    const interview = await this.prisma.interview.create({
      data: {
        resumeId: Number(data.resumeId),
        interviewerId: Number(data.interviewerId),
        round: Number(data.round),
        scheduledAt,
        duration: durationMinutes,
        type: data.type,
        result: InterviewResult.PENDING,
      },
      include: { resume: true },
    });
    await this.prisma.resume.update({ where: { id: Number(data.resumeId) }, data: { status: ResumeStatus.INTERVIEWING } });
    return interview;
  }

  async update(id: number, data: UpdateInterviewDto) {
    const current = await this.prisma.interview.findUnique({ where: { id }, include: { resume: true } });
    if (!current) throw new NotFoundException('Interview not found');

    const interviewerId = data.interviewerId !== undefined ? Number(data.interviewerId) : current.interviewerId;
    const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : current.scheduledAt;
    const durationMinutes = data.duration !== undefined ? Number(data.duration) : current.duration;

    const conflict = await this.availabilities.checkConflict(
      interviewerId,
      scheduledAt.toISOString(),
      durationMinutes,
      id
    );
    if (conflict.hasConflict) {
      throw new BadRequestException(conflict.reason || '面试时间冲突');
    }

    const updateData: any = {};
    if (data.resumeId !== undefined) updateData.resumeId = Number(data.resumeId);
    if (data.interviewerId !== undefined) updateData.interviewerId = Number(data.interviewerId);
    if (data.round !== undefined) updateData.round = Number(data.round);
    if (data.scheduledAt !== undefined) updateData.scheduledAt = new Date(data.scheduledAt);
    if (data.duration !== undefined) updateData.duration = Number(data.duration);
    if (data.type !== undefined) updateData.type = data.type;
    if (data.feedback !== undefined) updateData.feedback = data.feedback;
    if (data.score !== undefined) updateData.score = Number(data.score);
    if (data.result !== undefined) updateData.result = data.result;
    if (data.notes !== undefined) updateData.notes = data.notes;

    const updated = await this.prisma.interview.update({
      where: { id },
      data: updateData,
      include: { resume: true, interviewer: { select: publicUserSelect } },
    });
    return { ...updated, beforeStatus: current.result, candidateId: current.resume.candidateId };
  }
}
