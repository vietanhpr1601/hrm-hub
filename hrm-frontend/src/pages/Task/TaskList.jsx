import React, { useEffect, useState } from 'react';
import { Paper, Tabs, Tab, Box, Typography, Button, Chip, MenuItem, TextField as MuiTextField } from '@mui/material';
import { getProjects, getProjectById } from '../../services/projectService';
import AddIcon from '@mui/icons-material/Add';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

// UI components
import Table from '../../components/ui/Table';
import ConfirmationDialog from '../../components/ui/ConfirmationDialog';
import TaskFormDialog from './components/TaskFormDialog';
import QuickTaskDialog, { toTaskForm } from './components/QuickTaskDialog';
import KanbanBoard from './components/KanbanBoard';
import { TabComponent } from '../../components/ui/Tab';

// Zustand stores
import useTaskStore from '../../store/useTaskStore';
import { formatDate } from '../../LocalFunction';
import localStorageService from '../../services/localStorageService';
import PermissionGuard from '../../components/auth/PermissionGuard';
import { ROLES } from '../../constants/roles';
import useAuthStore from '../../store/useAuthStore';
import useProjectPermission from '../../hooks/useProjectPermission';

const TaskList = () => {
    const navigate = useNavigate();
    const hasRole = useAuthStore((state) => state.hasRole);
    const username = useAuthStore((state) => state.user?.username) || '';
    const projectKey = username ? `task_filter_project_${username}` : 'task_filter_project';
    const assigneeKey = username ? `task_filter_assignee_${username}` : 'task_filter_assignee';
    const [activeTab, setActiveTab] = useState(1); // 0 = Table, 1 = Kanban

    const {
        tasks,
        loadTasks,
        removeTask,
        page,
        setPage,
        pageSize,
        setPageSize,
        totalElements,
        openForm,
        setOpenForm,
        selectedTask,
        isViewMode,
        keyword,
        setKeyword,
        filters,
        setFilters,
        loadKanbanData,
        openConfirm,
        setOpenConfirm,
        taskToDelete,
        setTaskToDelete
    } = useTaskStore();

    const currentProjectId = filters.projectId?.id || filters.projectId;
    const { isProjectManager } = useProjectPermission(currentProjectId);
    const canManageTasks = useAuthStore.getState().hasPermission('PROJECT_MANAGE') || isProjectManager;

    // Ô chọn dự án luôn hiện ở đầu trang; tự chọn dự án đầu tiên để không phải mở bộ lọc.
    const [projects, setProjects] = useState(null);
    useEffect(() => {
        let active = true;
        getProjects().then(res => { if (active) setProjects((res?.data || []).filter(p => !p.isFinished || p.id === currentProjectId)); })
            .catch(() => { if (active) setProjects([]); });
        return () => { active = false; };
    }, []);
    const selectProject = (project) => {
        if (!project) return;
        const value = { id: project.id, name: project.name };
        localStorageService.setItem(projectKey, value);
        localStorageService.removeItem(assigneeKey);
        setFilters({ projectId: project.id });
    };
    useEffect(() => {
        if (projects?.length && (!currentProjectId || !projects.some(p => p.id === currentProjectId))) selectProject(projects[0]);
    }, [projects, currentProjectId]);
    const currentProject = projects?.find(p => p.id === currentProjectId);

    // Trang không còn ô tìm kiếm và bộ lọc nâng cao: chỉ lọc theo dự án đang chọn,
    // bỏ từ khóa và các điều kiện lọc cũ (người phụ trách, trạng thái...) còn lưu từ trước.
    useEffect(() => {
        if (keyword) setKeyword('');
        if (username) {
            // Mở từ trang dự án (/tasks/board?projectId=...) thì chọn sẵn dự án đó.
            const fromUrl = new URLSearchParams(window.location.search).get('projectId');
            const savedProject = fromUrl || localStorageService.getItem(projectKey);
            localStorageService.removeItem(assigneeKey);
            const initialFilters = {};
            if (savedProject) {
                initialFilters.projectId = savedProject.id || savedProject;
            }
            if (JSON.stringify(initialFilters) !== JSON.stringify(filters)) {
                setFilters(initialFilters);
            }
        } else {
            setFilters({});
        }
    }, [username, projectKey, assigneeKey]);

    // Load tasks for table view
    useEffect(() => {
        if (activeTab === 0) {
            loadTasks();
        }
    }, [page, pageSize, keyword, filters, activeTab]);

    // Load Kanban data when tab changes or project filter changes
    useEffect(() => {
        if (activeTab === 1 && filters.projectId) {
            const projId = filters.projectId?.id || filters.projectId;
            loadKanbanData(projId);
        }
    }, [filters.projectId, filters.assigneeId, filters.priority, filters.activityId, keyword, activeTab]);

    // Thêm công việc dùng hộp thoại gọn giống trang dự án; người được giao chọn trong thành viên dự án.
    const [quickTask, setQuickTask] = useState(null);
    const [members, setMembers] = useState([]);
    useEffect(() => {
        let active = true;
        setMembers([]);
        if (currentProjectId) {
            getProjectById(currentProjectId).then(res => { if (active) setMembers(res?.data?.staffs || []); })
                .catch(() => { if (active) setMembers([]); });
        }
        return () => { active = false; };
    }, [currentProjectId]);
    const reloadAfterSave = async () => {
        if (activeTab === 0) loadTasks();
        else if (currentProjectId) loadKanbanData(currentProjectId);
        try {
            const res = await getProjects();
            setProjects((res?.data || []).filter(p => !p.isFinished || p.id === currentProjectId));
        } catch { /* giữ danh sách cũ */ }
    };

    const handleAdd = () => setQuickTask(toTaskForm(null));

    const handleAddForStatus = (statusId) => setQuickTask(toTaskForm(null, { statusId }));

    const confirmDelete = async () => {
        if (taskToDelete?.id) {
            await removeTask(taskToDelete.id);
            toast.success("Xóa công việc thành công");
            setTaskToDelete(null);
            setOpenConfirm(false);
        }
    };

    const handleTabChange = (event, newValue) => {
        setActiveTab(newValue);
    };

    const columns = [
        {
            title: 'Mã',
            field: 'code',
            width: 120,
            render: (rowData) => <span className="font-semibold text-primary">{rowData.code}</span>
        },
        {
            title: 'Tên công việc',
            field: 'name',
            minWidth: 200,
            render: (rowData) => <span className="font-semibold">{rowData.name}</span>
        },
        {
            title: 'Dự án',
            field: 'projectName',
            minWidth: 150,
            render: (rowData) => <span>{rowData.projectName || '—'}</span>
        },
        {
            title: 'Hoạt động',
            field: 'activityName',
            width: 150,
            render: (rowData) => <span>{rowData.activityName || '—'}</span>
        },
        {
            title: 'Trạng thái',
            field: 'statusName',
            width: 130,
            render: (rowData) => (
                <Chip
                    label={rowData.statusName || '—'}
                    size="small"
                    style={{
                        backgroundColor: `${rowData.statusColor || '#1976d2'}15`,
                        color: rowData.statusColor || '#1976d2',
                        border: `1px solid ${rowData.statusColor || '#1976d2'}`
                    }}
                />
            )
        },
        {
            title: 'Người phụ trách',
            field: 'assigneeName',
            width: 150,
            render: (rowData) => <span>{rowData.assigneeName || '—'}</span>
        },
        {
            title: 'Ngày tạo',
            field: 'createDate',
            width: 130,
            render: (rowData) => <span>{formatDate(rowData.createDate)}</span>
        }
    ];

    return (
        <>
            <Paper elevation={0} className="p-4 border border-border">
                <Box className="flex flex-wrap items-center gap-3">
                    <MuiTextField select size="small" label="Dự án" value={currentProjectId || ''} sx={{ minWidth: 320 }}
                        onChange={(event) => selectProject(projects?.find(p => p.id === event.target.value))}
                        disabled={!projects?.length}>
                        {(projects || []).map(p => <MenuItem key={p.id} value={p.id}>{p.name}{p.companyName ? ` — ${p.companyName}` : ''}</MenuItem>)}
                    </MuiTextField>
                    {currentProject && (
                        <Typography variant="body2" color="text.secondary">
                            Tiến độ: <b>{currentProject.progress ?? 0}%</b>{currentProject.taskTotal ? ` (${currentProject.taskDone}/${currentProject.taskTotal} việc đã hoàn thành)` : ''} · Kéo thẻ sang cột “Hoàn thành” khi xong việc.
                        </Typography>
                    )}
                    {projects && !projects.length && (
                        <Typography variant="body2" color="text.secondary">Chưa có dự án nào. Tạo dự án ở mục “Dự án” trước, rồi quay lại giao việc.</Typography>
                    )}
                    {canManageTasks && (
                        <Button variant="contained" size="small" onClick={handleAdd} startIcon={<AddIcon fontSize="small" />}
                            className="normal-case whitespace-nowrap !shadow-none" sx={{ ml: 'auto' }}>
                            Thêm công việc
                        </Button>
                    )}
                </Box>

                {(() => {
                    const tabList = [
                        {
                            label: 'Dạng danh sách',
                            content: (
                                <>
                                    {currentProjectId ? (
                                        <Box className="mt-4">
                                            <Table
                                                columns={columns}
                                                data={tasks}
                                                totalElements={totalElements}
                                                page={page}
                                                pageSize={pageSize}
                                                handleChangePage={(e, p) => setPage(p)}
                                                setRowsPerPage={(e) => setPageSize(parseInt(e.target.value, 10))}
                                            />
                                        </Box>
                                    ) : (
                                        <Box className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-md bg-gray-50/50">
                                            <Typography className="text-gray-500 mb-2 font-medium">
                                                Chọn dự án ở ô “Dự án” phía trên để xem công việc
                                            </Typography>
                                        </Box>
                                    )}
                                </>
                            )
                        },
                        {
                            label: 'Bảng Kanban',
                            content: (
                                <>
                                    {currentProjectId ? (
                                        <KanbanBoard
                                            onAddTask={handleAddForStatus}
                                            onEditTask={(task) => setQuickTask(toTaskForm(task))}
                                            canManage={canManageTasks}
                                        />
                                    ) : (
                                        <Box className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-md bg-gray-50/50">
                                            <Typography className="text-gray-500 mb-2 font-medium">
                                                Chọn dự án ở ô “Dự án” phía trên để xem bảng Kanban
                                            </Typography>
                                        </Box>
                                    )}
                                </>
                            )
                        }
                    ];

                    return (
                        <TabComponent
                            tabList={tabList}
                            value={activeTab}
                            handleChange={handleTabChange}
                            hideIcon
                        />
                    );
                })()}
            </Paper>

            {/* Dialog Form Thêm/Sửa */}
            {openForm && (
                <TaskFormDialog
                    open={openForm}
                    onClose={() => setOpenForm(false)}
                    taskData={selectedTask}
                    isViewMode={isViewMode}
                    onSaveSuccess={() => {
                        if (activeTab === 0) {
                            loadTasks();
                        } else if (currentProjectId) {
                            loadKanbanData(currentProjectId);
                        }
                    }}
                />
            )}

            {/* Thêm công việc (hộp thoại gọn) */}
            <QuickTaskDialog open={Boolean(quickTask)} projectId={currentProjectId} members={members} task={quickTask}
                onClose={() => setQuickTask(null)} onSaved={reloadAfterSave} />

            {/* Dialog Xác nhận xóa */}
            <ConfirmationDialog
                open={openConfirm}
                onConfirmDialogClose={() => setOpenConfirm(false)}
                onYesClick={confirmDelete}
                title="Xác nhận xóa công việc"
                text={`Bạn có chắc chắn muốn xóa công việc ${taskToDelete?.code} - "${taskToDelete?.name}"? Thao tác này không thể hoàn tác.`}
                agree="Xác nhận"
                cancel="Hủy bỏ"
            />
        </>
    );
};

export default TaskList;
