export enum JobStatus { DRAFT = 'DRAFT', OPEN = 'OPEN', PAUSED = 'PAUSED', CLOSED = 'CLOSED', ARCHIVED = 'ARCHIVED' }
export enum ResumeStatus { SUBMITTED = 'SUBMITTED', SCREENING = 'SCREENING', SHORTLISTED = 'SHORTLISTED', INTERVIEWING = 'INTERVIEWING', OFFERED = 'OFFERED', HIRED = 'HIRED', REJECTED = 'REJECTED' }
export enum InterviewResult { PASS = 'PASS', FAIL = 'FAIL', PENDING = 'PENDING' }
export enum OfferStatus { DRAFT = 'DRAFT', APPROVED = 'APPROVED', SENT = 'SENT', ACCEPTED = 'ACCEPTED', REJECTED = 'REJECTED', WITHDRAWN = 'WITHDRAWN' }
export enum InterviewType { PHONE = 'PHONE', ONSITE = 'ONSITE', VIDEO = 'VIDEO', TECHNICAL = 'TECHNICAL' }
export enum UserRole { HR = 'HR', INTERVIEWER = 'INTERVIEWER', HIRING_MANAGER = 'HIRING_MANAGER', ADMIN = 'ADMIN' }
export enum AvailabilityRepeatType { NONE = 'NONE', DAILY = 'DAILY', WEEKLY = 'WEEKLY' }

export const statusText: Record<string, string> = {
  DRAFT: '草稿',
  OPEN: '开放中',
  PAUSED: '已暂停',
  CLOSED: '已关闭',
  ARCHIVED: '已归档',
  SUBMITTED: '已提交',
  SCREENING: '筛选中',
  SHORTLISTED: '已入围',
  INTERVIEWING: '面试中',
  OFFERED: '已发Offer',
  HIRED: '已入职',
  REJECTED: '已拒绝',
  PASS: '通过',
  FAIL: '未通过',
  PENDING: '待反馈',
  APPROVED: '已审批',
  SENT: '已发送',
  ACCEPTED: '已接受',
  WITHDRAWN: '已撤回',
  NONE: '不重复',
  DAILY: '每天',
  WEEKLY: '每周',
};
