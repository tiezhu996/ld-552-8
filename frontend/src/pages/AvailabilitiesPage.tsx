import { Button, Card, DatePicker, Form, Input, List, Modal, Select, Space, Tag, message } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { AvailabilityRepeatType, statusText } from '../constants/enums';
import { api } from '../utils/api';
import { useAuthStore } from '../stores/authStore';

const { RangePicker } = DatePicker;

export default function AvailabilitiesPage() {
  const [items, setItems] = useState<InterviewerAvailability[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<InterviewerAvailability | null>(null);
  const [loading, setLoading] = useState(false);
  const { user } = useAuthStore();
  const [form] = Form.useForm();

  const canManageAll: boolean = user?.role === 'HR' || user?.role === 'ADMIN' || user?.role === 'HIRING_MANAGER';

  const loadAvailabilities = async (): Promise<void> => {
    setLoading(true);
    try {
      const params: Record<string, any> = {};
      if (!canManageAll) {
        params.interviewerId = user?.id;
      }
      const { data } = await api.get('/interviewer-availabilities', { params });
      setItems(data);
    } catch (e: any) {
      message.error(e?.response?.data?.message || '加载可预约时段失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAvailabilities();
  }, [user]);

  const openCreate = (): void => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      repeatType: AvailabilityRepeatType.NONE,
    });
    setOpen(true);
  };

  const openEdit = (item: InterviewerAvailability): void => {
    setEditing(item);
    form.setFieldsValue({
      interviewerId: item.interviewerId,
      timeRange: [dayjs(item.startAt), dayjs(item.endAt)],
      repeatType: item.repeatType,
      repeatEndAt: item.repeatEndAt ? dayjs(item.repeatEndAt) : undefined,
      note: item.note,
    });
    setOpen(true);
  };

  const handleSubmit = async (values: any): Promise<void> => {
    const [startAt, endAt] = values.timeRange as [Dayjs, Dayjs];
    const payload: Record<string, any> = {
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      repeatType: values.repeatType,
      repeatEndAt: values.repeatEndAt ? values.repeatEndAt.toISOString() : undefined,
      note: values.note,
    };
    if (canManageAll) {
      payload.interviewerId = Number(values.interviewerId);
    }

    try {
      if (editing) {
        await api.patch(`/interviewer-availabilities/${editing.id}`, payload);
        message.success('可预约时段已更新');
      } else {
        await api.post('/interviewer-availabilities', payload);
        message.success('可预约时段已创建');
      }
      setOpen(false);
      loadAvailabilities();
    } catch (e: any) {
      message.error(e?.response?.data?.message || '操作失败');
    }
  };

  const handleDelete = async (id: number): Promise<void> => {
    try {
      await api.delete(`/interviewer-availabilities/${id}`);
      message.success('已删除');
      loadAvailabilities();
    } catch (e: any) {
      message.error(e?.response?.data?.message || '删除失败');
    }
  };

  const renderRepeat = (item: InterviewerAvailability): React.ReactNode => {
    if (item.repeatType === AvailabilityRepeatType.NONE) {
      return <Tag color="default">单次</Tag>;
    }
    const repeatText: string = statusText[item.repeatType] || item.repeatType;
    const endText: string = item.repeatEndAt ? `至 ${dayjs(item.repeatEndAt).format('YYYY-MM-DD')}` : '';
    return <Tag color="blue">{repeatText} {endText}</Tag>;
  };

  return (
    <>
      <h1 className="page-title">面试官可预约时段</h1>
      <p className="subtle">维护每位面试官可接受面试的时间范围，排期时系统会自动避开冲突。</p>

      <div className="toolbar">
        <Space>
          <Button type="primary" onClick={openCreate}>新增可预约时段</Button>
          <Button onClick={loadAvailabilities}>刷新</Button>
        </Space>
      </div>

      <Card className="tf-card" loading={loading}>
        <List
          dataSource={items}
          renderItem={(item: InterviewerAvailability) => (
            <List.Item
              actions={[
                <Button size="small" type="link" onClick={() => openEdit(item)}>编辑</Button>,
                canManageAll && (
                  <Button size="small" type="link" danger onClick={() => handleDelete(item.id)}>删除</Button>
                ),
              ].filter(Boolean) as React.ReactNode[]}
            >
              <List.Item.Meta
                avatar={<div style={{ width: 40, height: 40, borderRadius: 20, background: '#1f7a5c', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>{item.interviewer?.name?.[0] || '?'}</div>}
                title={
                  <Space>
                    <span>{item.interviewer?.name || `面试官 #${item.interviewerId}`}</span>
                    {renderRepeat(item)}
                  </Space>
                }
                description={
                  <Space direction="vertical" size={4}>
                    <span>{dayjs(item.startAt).format('YYYY-MM-DD HH:mm')} — {dayjs(item.endAt).format('HH:mm')}</span>
                    {item.note && <Tag color="gold">备注：{item.note}</Tag>}
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      </Card>

      <Modal
        title={editing ? '编辑可预约时段' : '新增可预约时段'}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form layout="vertical" form={form} onFinish={handleSubmit}>
          {canManageAll && (
            <Form.Item label="面试官 ID" name="interviewerId" rules={[{ required: true, message: '请输入面试官 ID' }]}>
              <Input type="number" />
            </Form.Item>
          )}
          <Form.Item label="时间范围" name="timeRange" rules={[{ required: true, message: '请选择时间范围' }]}>
            <RangePicker showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="重复类型" name="repeatType" rules={[{ required: true }]}>
            <Select options={Object.values(AvailabilityRepeatType).map(v => ({ value: v, label: statusText[v] }))} />
          </Form.Item>
          <Form.Item label="重复结束日期" name="repeatEndAt" dependencies={['repeatType']} rules={[
            ({ getFieldValue }) => ({
              validator(_, value) {
                const repeatType = getFieldValue('repeatType');
                if (repeatType !== AvailabilityRepeatType.NONE && !value) {
                  return Promise.reject('重复类型需要设置结束日期');
                }
                return Promise.resolve();
              },
            }),
          ]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="备注" name="note">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>保存</Button>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
