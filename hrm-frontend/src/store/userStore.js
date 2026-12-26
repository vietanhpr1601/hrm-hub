import { create } from 'zustand';
import { toast } from 'sonner';
import { getUsers, deleteUser, saveUser, pagingUsers } from '../services/UserService';
import { getRoles } from '../services/RoleService';

const useUserStore = create((set, get) => ({
    users: [],
    roles: [],
    loading: false,
    totalElements: 0,
    page: 1,
    pageSize: 10,
    keyword: '',
    active: null,
    departmentId: null,
    positionId: null,
    roleId: null,
    selectedUser: null,
    openForm: false,

    // Actions
    setPage: (page) => set({ page }),
    setPageSize: (pageSize) => set({ pageSize, page: 1 }),
    setKeyword: (keyword) => set({ keyword, page: 1 }),
    setActive: (active) => set({ active, page: 1 }),
    setDepartmentId: (departmentId) => set({ departmentId, page: 1 }),
    setPositionId: (positionId) => set({ positionId, page: 1 }),
    setRoleId: (roleId) => set({ roleId, page: 1 }),
    setOpenForm: (open) => set({ openForm: open }),
    setSelectedUser: (user) => set({ selectedUser: user }),
    resetFilters: () => set({ 
        keyword: '', 
        active: null, 
        departmentId: null, 
        positionId: null, 
        roleId: null, 
        page: 1 
    }),
    resetStore: () => set({
        users: [],
        roles: [],
        loading: false,
        totalElements: 0,
        page: 1,
        pageSize: 10,
        keyword: '',
        active: null,
        departmentId: null,
        positionId: null,
        roleId: null,
        selectedUser: null,
        openForm: false,
    }),

    loadUsers: async () => {
        set({ loading: true });
        try {
            const { page, pageSize, keyword, active, departmentId, positionId, roleId } = get();
            const response = await pagingUsers({ 
                pageIndex: page, 
                pageSize, 
                keyword,
                active,
                departmentId,
                positionId,
                roleId
            });
            set({ 
                users: response?.data?.content || [], 
                totalElements: response?.data?.totalElements || 0,
                loading: false 
            });
        } catch (error) {
            console.error('Error loading users:', error);
            set({ loading: false });
        }
    },

    removeUser: async (id) => {
        try {
            await deleteUser(id);
            get().loadUsers();
        } catch (error) {
            console.error('Error removing user:', error);
        }
    },

    // Lỗi được báo cho người dùng và ném tiếp, để form không tự đóng như thể đã lưu thành công.
    addUser: async (user) => {
        try {
            await saveUser(user);
            get().loadUsers();
            set({ openForm: false });
            toast.success('Thêm tài khoản thành công');
        } catch (error) {
            console.error('Error adding user:', error);
            toast.error(error?.response?.data?.message || 'Không thêm được tài khoản');
            throw error;
        }
    },

    modifyUser: async (id, user) => {
        try {
            await saveUser({ ...user, id });
            get().loadUsers();
            set({ openForm: false });
            toast.success('Cập nhật tài khoản thành công');
        } catch (error) {
            console.error('Error modifying user:', error);
            toast.error(error?.response?.data?.message || 'Không cập nhật được tài khoản');
            throw error;
        }
    },

    loadRoles: async () => {
        try {
            const response = await getRoles();
            set({ roles: response?.data || [] });
        } catch (error) {
            console.error('Error loading roles:', error);
        }
    },
}));

export default useUserStore;
