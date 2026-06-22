import { Button, Calendar, Card, DatePicker, Form, Input, List, Modal, Select, Space, Tag, message } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { InterviewResult, InterviewType, statusText } from '../constants/enums';
import { api } from '../utils/api';

const { Option } = Select;

export default function InterviewsPage() {
  const [items, setItems] = useState<Interview[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Interview>();
  const [freeSlots, setFreeSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [createForm] = Form.useForm();
  const [feedbackForm] = Form.useForm();

  const load = async (): Promise<void> => {
    const { data } = await api.get('/interviews');
    setItems(data);
  };

  useEffect(() => {
    load();
  }, []);

  const byDate = useMemo<Record<string, Interview[]>>(() =>
    items.reduce<Record<string, Interview[]>>((acc, i) => {
      const k = dayjs(i.scheduledAt).format('YYYY-MM-DD');
      (acc[k] ||= []).push(i);
      return acc;
    }, {}),
    [items]
  );

  const interviewerIdVal: number | undefined = createForm.getFieldValue('interviewerId');
  const dateVal: Dayjs | undefined = createForm.getFieldValue('date');
  const durationVal: number = createForm.getFieldValue('duration') ?? 60;

  const loadFreeSlots = async (): Promise<void> => {
    const interviewerId: number | undefined = createForm.getFieldValue('interviewerId');
    const date: Dayjs | undefined = createForm.getFieldValue('date');
    const duration: number = createForm.getFieldValue('duration') ?? 60;

    if (!interviewerId || !date || !duration) {
      setFreeSlots([]);
      return;
    }

    setLoadingSlots(true);
    try {
      const rangeStart: string = date.startOf('day').toISOString();
      const rangeEnd: string = date.endOf('day').toISOString();
      const { data } = await api.get('/interviewer-availabilities/free-slots', {
        params: { interviewerId, rangeStart, rangeEnd, durationMinutes: duration },
      });
      setFreeSlots(data);
      createForm.setFieldsValue({ scheduledAt: undefined });
    } catch (e: any) {
      message.error(e?.response?.data?.message || '获取空闲时段失败');
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (open && interviewerIdVal && dateVal && durationVal) {
      loadFreeSlots();
    } else {
      setFreeSlots([]);
    }
  }, [open, interviewerIdVal, dateVal, durationVal]);

  const openCreate = (): void => {
    createForm.resetFields();
    createForm.setFieldsValue({ round: 1, duration: 60, type: InterviewType.TECHNICAL });
    setFreeSlots([]);
    setOpen(true);
  };

  const create = async (values: any): Promise<void> => {
    try {
      await api.post('/interviews', {
        resumeId: Number(values.resumeId),
        interviewerId: Number(values.interviewerId),
        round: Number(values.round),
        scheduledAt: values.scheduledAt,
        duration: Number(values.duration),
        type: values.type,
      });
      message.success('面试已安排');
      setOpen(false);
      load();
    } catch (e: any) {
      message.error(e?.response?.data?.message || '安排面试失败');
    }
  };

  const finish = async (values: any): Promise<void> => {
    if (!active) return;
    try {
      await api.patch(`/interviews/${active.id}`, { ...values, score: Number(values.score) });
      message.success('反馈已保存');
      setActive(undefined);
      load();
    } catch (e: any) {
      message.error(e?.response?.data?.message || '保存反馈失败');
    }
  };

  return (
    <>
      <h1 className="page-title">面试日历</h1>
      <p className="subtle">月视图聚合全部安排，右侧处理待反馈面试。排期时会自动加载面试官的空闲时段并拦截冲突。</p>

      <div className="toolbar">
        <Space>
          <Button type="primary" onClick={openCreate}>安排新面试</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 18 }}>
        <Card className="tf-card">
          <Calendar
            fullscreen={false}
            cellRender={(date: Dayjs) =>
              byDate[date.format('YYYY-MM-DD')]?.map(i => (
                <Tag key={i.id} color="green">
                  {i.resume?.candidate?.name} R{i.round}
                </Tag>
              ))
            }
          />
        </Card>

        <Card className="tf-card" title="待反馈列表">
          <List
            dataSource={items.filter(i => i.result === InterviewResult.PENDING)}
            renderItem={(i: Interview) => (
              <List.Item actions={[<Button size="small" onClick={() => { setActive(i); feedbackForm.setFieldsValue({ result: InterviewResult.PASS, score: 8, feedback: i.feedback }); }}>反馈</Button>]}>
                {i.resume?.candidate?.name} · {dayjs(i.scheduledAt).format('MM-DD HH:mm')}
              </List.Item>
            )}
          />
        </Card>
      </div>

      <Modal
        title="安排面试"
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnClose
        width={560}
      >
        <Form layout="vertical" form={createForm} onFinish={create}>
          <Form.Item label="简历 ID" name="resumeId" rules={[{ required: true, message: '请输入简历 ID' }]}>
            <Input type="number" />
          </Form.Item>
          <Form.Item label="面试官 ID" name="interviewerId" rules={[{ required: true, message: '请输入面试官 ID' }]}>
            <Input type="number" onChange={loadFreeSlots} />
          </Form.Item>
          <Form.Item label="轮次" name="round" rules={[{ required: true, message: '请输入轮次' }]}>
            <Input type="number" min={1} />
          </Form.Item>
          <Form.Item label="面试时长(分钟)" name="duration" rules={[{ required: true, message: '请输入时长' }]}>
            <Select onChange={loadFreeSlots}>
              <Option value={30}>30 分钟</Option>
              <Option value={45}>45 分钟</Option>
              <Option value={60}>60 分钟</Option>
              <Option value={90}>90 分钟</Option>
              <Option value={120}>120 分钟</Option>
            </Select>
          </Form.Item>
          <Form.Item label="类型" name="type" rules={[{ required: true, message: '请选择类型' }]}>
            <Select options={Object.values(InterviewType).map(v => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item label="选择日期" name="date" rules={[{ required: true, message: '请选择日期' }]}>
            <DatePicker style={{ width: '100%' }} onChange={loadFreeSlots} disabledDate={(current: Dayjs) => current && current < dayjs().startOf('day')} />
          </Form.Item>

          <Card size="small" title="可选空闲时段（仅显示面试官空闲且无冲突的时段）" style={{ marginBottom: 16 }} loading={loadingSlots}>
            <Form.Item name="scheduledAt" rules={[{ required: true, message: '请选择一个空闲时段' }]} noStyle>
              <Select
                placeholder={loadingSlots ? '正在加载空闲时段...' : (freeSlots.length ? '请选择一个时段' : '该日无空闲时段，请换日期或添加可预约时间')}
                style={{ width: '100%' }}
                disabled={loadingSlots || freeSlots.length === 0}
                allowClear
              >
                {freeSlots.map((slot: TimeSlot, idx: number) => (
                  <Option key={idx} value={slot.startAt}>
                    {dayjs(slot.startAt).format('HH:mm')} - {dayjs(slot.endAt).format('HH:mm')}
                  </Option>
                ))}
              </Select>
            </Form.Item>
            {!loadingSlots && freeSlots.length === 0 && interviewerIdVal && dateVal && (
              <Tag color="orange" style={{ marginTop: 8 }}>请确认面试官已设置可预约时段</Tag>
            )}
          </Card>

          <Form.Item>
            <Button type="primary" htmlType="submit" block>保存</Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="完成面试反馈"
        open={!!active}
        onCancel={() => setActive(undefined)}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={feedbackForm} onFinish={finish}>
          <Form.Item label="结果" name="result" rules={[{ required: true }]}>
            <Select options={Object.values(InterviewResult).map(v => ({ value: v, label: statusText[v] }))} />
          </Form.Item>
          <Form.Item label="评分" name="score" rules={[{ required: true }]}>
            <Input type="number" min={1} max={10} />
          </Form.Item>
          <Form.Item label="反馈" name="feedback">
            <Input.TextArea />
          </Form.Item>
          <Button type="primary" htmlType="submit">提交反馈</Button>
        </Form>
      </Modal>
    </>
  );
}
