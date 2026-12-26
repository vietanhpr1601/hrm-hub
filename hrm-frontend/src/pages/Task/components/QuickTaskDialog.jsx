import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { toast } from 'sonner';
import { saveTask } from '../../../services/taskService';

const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const emptyTask = () => ({ id: null, name: '', assigneeId: '', startDate: today(), endDate: '', description: '', statusId: null });

/** Mô tả tạo bằng trình soạn thảo cũ là HTML; hộp thoại gọn dùng chữ thường nên chuyển sang văn bản. */
const htmlToText = (value) => {
    if (!value || !/<[a-z][\s\S]*>/i.test(value)) return value || '';
    const withBreaks = value.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n');
    const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
    return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
};

/**
 * Chuyển công việc (từ API) sang dữ liệu của form; null = thêm mới (ngày bắt đầu mặc định là hôm nay).
 * Khi sửa, giữ lại các trường hộp thoại không hiển thị (mức ưu tiên, giờ ước tính, hoạt động) vì backend ghi đè mọi trường khi lưu.
 */
export const toTaskForm = (task, defaults = {}) => (task ? {
    id: task.id, code: task.code || '', name: task.name || '', assigneeId: task.assigneeId || '', assigneeName: task.assigneeName || '',
    description: htmlToText(task.description),
    startDate: task.startTime ? String(task.startTime).slice(0, 10) : '',
    endDate: task.endTime ? String(task.endTime).slice(0, 10) : '', statusId: task.statusId || null,
    priority: task.priority ?? null, estimateHour: task.estimateHour ?? null, activityId: task.activityId || null,
} : { ...emptyTask(), ...defaults });

/**
 * Hộp thoại thêm / sửa công việc gọn: tên, người được giao (chỉ người tham gia dự án), ngày bắt đầu, hạn hoàn thành, mô tả.
 * Dùng chung cho trang chi tiết dự án và Bảng Kanban.
 */
const QuickTaskDialog = ({ open, projectId, members = [], task, onClose, onSaved }) => {
    const [form, setForm] = useState(task || emptyTask());
    const [saving, setSaving] = useState(false);

    useEffect(() => { if (open) setForm(task || emptyTask()); }, [open, task]);
    const dateError = form.startDate && form.endDate && form.endDate < form.startDate;

    const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
    const close = () => { if (!saving) onClose(); };

    const submit = async () => {
        if (!form.name.trim()) { toast.error('Nhập tên công việc'); return; }
        if (!projectId) { toast.error('Chưa chọn dự án'); return; }
        if (dateError) { toast.error('Hạn hoàn thành phải sau hoặc bằng ngày bắt đầu'); return; }
        setSaving(true);
        try {
            await saveTask({
                id: form.id, projectId, name: form.name.trim(), description: form.description,
                assigneeId: form.assigneeId || null, statusId: form.statusId || null,
                priority: form.priority ?? 2, estimateHour: form.estimateHour ?? null, activityId: form.activityId || null,
                startTime: form.startDate ? `${form.startDate}T00:00:00` : null,
                endTime: form.endDate ? `${form.endDate}T23:59:00` : null,
            });
            toast.success(form.id ? 'Đã cập nhật công việc' : `Đã thêm công việc${form.assigneeId ? ' và gửi email cho người được giao' : ''}`);
            onClose();
            if (onSaved) await onSaved();
        } catch (failure) {
            toast.error(failure?.response?.data?.message || 'Không lưu được công việc');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={close} fullWidth maxWidth="md">
            <DialogTitle sx={{ fontWeight: 700 }}>{form.id ? `Sửa công việc${form.code ? `: ${form.code}` : ''}` : 'Thêm công việc'}</DialogTitle>
            {/* Không dùng Grid: theme chung ép paddingTop = 0 cho Grid item nên các ô sẽ dính nhau và nhãn bị che. */}
            <DialogContent dividers sx={{ px: 3, py: 3 }}>
                <Stack spacing={3} sx={{ pt: 1 }}>
                    <TextField label="Tên công việc" required fullWidth value={form.name} onChange={set('name')}
                        placeholder="VD: Làm trang giỏ hàng" autoFocus InputLabelProps={{ shrink: true }} />
                    <TextField select label="Giao cho" fullWidth value={form.assigneeId} onChange={set('assigneeId')}
                        InputLabelProps={{ shrink: true }} SelectProps={{ displayEmpty: true }}
                        helperText={members.length ? 'Chỉ chọn được người tham gia dự án' : 'Dự án chưa có người tham gia'}>
                        <MenuItem value="">— Chưa giao —</MenuItem>
                        {form.assigneeId && !members.some((m) => m.staffId === form.assigneeId) && (
                            <MenuItem value={form.assigneeId}>{form.assigneeName || 'Người đang được giao'} (không còn trong dự án)</MenuItem>
                        )}
                        {members.map((m) => (
                            <MenuItem key={m.staffId} value={m.staffId}>{m.displayName}{m.roleName ? ` — ${m.roleName}` : ''}</MenuItem>
                        ))}
                    </TextField>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} alignItems="flex-start">
                        <TextField label="Ngày bắt đầu" type="date" fullWidth InputLabelProps={{ shrink: true }}
                            value={form.startDate} onChange={set('startDate')} />
                        <TextField label="Hạn hoàn thành" type="date" fullWidth InputLabelProps={{ shrink: true }}
                            value={form.endDate} onChange={set('endDate')} inputProps={{ min: form.startDate || undefined }}
                            error={Boolean(dateError)} helperText={dateError ? 'Hạn hoàn thành phải sau hoặc bằng ngày bắt đầu' : ' '} />
                    </Stack>
                    <TextField label="Mô tả" fullWidth multiline minRows={5} value={form.description} onChange={set('description')}
                        InputLabelProps={{ shrink: true }} placeholder="Nội dung, yêu cầu của công việc" />
                    {!form.id && !form.statusId && (
                        <Alert severity="info">Công việc mới có trạng thái “Chưa làm”. Người được giao nhận email thông báo và tự cập nhật Đang làm / Hoàn thành.</Alert>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button onClick={close} disabled={saving}>Hủy</Button>
                <Button variant="contained" onClick={submit} disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu'}</Button>
            </DialogActions>
        </Dialog>
    );
};

export default QuickTaskDialog;
