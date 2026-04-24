import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { tasksAPI, adminAPI } from '../api';

const STATUS_COLORS = {
  pending: '#f59e0b',
  in_progress: '#3b82f6',
  completed: '#10b981',
  cancelled: '#ef4444',
};

const PRIORITY_COLORS = { low: '#6b7280', medium: '#f59e0b', high: '#ef4444' };

const Dashboard = () => {
  const { user, logout, isAdmin } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [filters, setFilters] = useState({ status: '', priority: '', search: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [form, setForm] = useState({ title: '', description: '', status: 'pending', priority: 'medium', due_date: '' });

  const showMsg = (type, text) => { setMsg({ type, text }); setTimeout(() => setMsg({ type: '', text: '' }), 3000); };

  const fetchTasks = useCallback(async () => {
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.search) params.search = filters.search;
      const res = await tasksAPI.getAll(params);
      setTasks(res.data.data);
    } catch { showMsg('error', 'Failed to load tasks'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  useEffect(() => {
    if (isAdmin) {
      adminAPI.getStats().then(r => setStats(r.data.data)).catch(() => {});
    }
  }, [isAdmin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editTask) {
        await tasksAPI.update(editTask.id, form);
        showMsg('success', 'Task updated!');
      } else {
        await tasksAPI.create(form);
        showMsg('success', 'Task created!');
      }
      setShowForm(false); setEditTask(null);
      setForm({ title: '', description: '', status: 'pending', priority: 'medium', due_date: '' });
      fetchTasks();
    } catch (err) { showMsg('error', err.response?.data?.message || 'Error saving task'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await tasksAPI.delete(id);
      showMsg('success', 'Task deleted');
      fetchTasks();
    } catch { showMsg('error', 'Failed to delete task'); }
  };

  const startEdit = (task) => {
    setEditTask(task);
    setForm({ title: task.title, description: task.description || '', status: task.status, priority: task.priority, due_date: task.due_date?.split('T')[0] || '' });
    setShowForm(true);
  };

  return (
    <div style={S.page}>
      {/* Header */}
      <header style={S.header}>
        <div style={S.logo}>⚡ TaskFlow</div>
        <div style={S.headerRight}>
          <span style={S.userBadge}>{user?.name} • <span style={{ color: user?.role === 'admin' ? '#f59e0b' : '#6c63ff' }}>{user?.role}</span></span>
          <button style={S.logoutBtn} onClick={logout}>Logout</button>
        </div>
      </header>

      <div style={S.main}>
        {/* Flash message */}
        {msg.text && (
          <div style={{ ...S.flash, background: msg.type === 'success' ? '#10b98122' : '#ef444422', borderColor: msg.type === 'success' ? '#10b981' : '#ef4444', color: msg.type === 'success' ? '#10b981' : '#ef4444' }}>
            {msg.text}
          </div>
        )}

        {/* Admin Stats */}
        {isAdmin && stats && (
          <div style={S.statsRow}>
            {[
              { label: 'Total Users', value: stats.users.total, color: '#6c63ff' },
              { label: 'Active Users', value: stats.users.active, color: '#10b981' },
              { label: 'Total Tasks', value: stats.tasks.total, color: '#3b82f6' },
              { label: 'Completed', value: stats.tasks.byStatus?.completed || 0, color: '#f59e0b' },
            ].map(s => (
              <div key={s.label} style={S.statCard}>
                <div style={{ ...S.statNum, color: s.color }}>{s.value}</div>
                <div style={S.statLabel}>{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Controls */}
        <div style={S.controls}>
          <div style={S.filters}>
            <input style={S.filterInput} placeholder="Search tasks..." value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })} />
            <select style={S.filterInput} value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All Status</option>
              {['pending', 'in_progress', 'completed', 'cancelled'].map(s => <option key={s}>{s}</option>)}
            </select>
            <select style={S.filterInput} value={filters.priority} onChange={e => setFilters({ ...filters, priority: e.target.value })}>
              <option value="">All Priority</option>
              {['low', 'medium', 'high'].map(p => <option key={p}>{p}</option>)}
            </select>
          </div>
          <button style={S.addBtn} onClick={() => { setShowForm(true); setEditTask(null); setForm({ title: '', description: '', status: 'pending', priority: 'medium', due_date: '' }); }}>
            + New Task
          </button>
        </div>

        {/* Task Form Modal */}
        {showForm && (
          <div style={S.overlay}>
            <div style={S.modal}>
              <h3 style={S.modalTitle}>{editTask ? 'Edit Task' : 'New Task'}</h3>
              <form onSubmit={handleSubmit} style={S.modalForm}>
                <input style={S.input} placeholder="Task title *" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
                <textarea style={{ ...S.input, height: 80, resize: 'vertical' }} placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                <div style={{ display: 'flex', gap: 10 }}>
                  <select style={S.input} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                    {['pending', 'in_progress', 'completed', 'cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select style={S.input} value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                    {['low', 'medium', 'high'].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <input style={S.input} type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} />
                <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                  <button style={S.addBtn} type="submit">{editTask ? 'Update' : 'Create'}</button>
                  <button style={S.cancelBtn} type="button" onClick={() => { setShowForm(false); setEditTask(null); }}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Task List */}
        {loading ? (
          <div style={S.empty}>Loading tasks...</div>
        ) : tasks.length === 0 ? (
          <div style={S.empty}>No tasks found. Create your first task!</div>
        ) : (
          <div style={S.taskGrid}>
            {tasks.map(task => (
              <div key={task.id} style={S.taskCard}>
                <div style={S.taskTop}>
                  <span style={{ ...S.badge, background: STATUS_COLORS[task.status] + '22', color: STATUS_COLORS[task.status] }}>{task.status}</span>
                  <span style={{ ...S.badge, background: PRIORITY_COLORS[task.priority] + '22', color: PRIORITY_COLORS[task.priority] }}>{task.priority}</span>
                </div>
                <h4 style={S.taskTitle}>{task.title}</h4>
                {task.description && <p style={S.taskDesc}>{task.description}</p>}
                {isAdmin && <p style={S.taskMeta}>👤 {task.user_name}</p>}
                {task.due_date && <p style={S.taskMeta}>📅 {new Date(task.due_date).toLocaleDateString()}</p>}
                <div style={S.taskActions}>
                  <button style={S.editBtn} onClick={() => startEdit(task)}>Edit</button>
                  <button style={S.deleteBtn} onClick={() => handleDelete(task.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const S = {
  page: { minHeight: '100vh', background: '#0f0f1a', fontFamily: "'Segoe UI', sans-serif", color: '#eee' },
  header: { background: '#1a1a2e', padding: '0 24px', height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #2a2a4a', position: 'sticky', top: 0, zIndex: 100 },
  logo: { fontSize: 20, fontWeight: 800, color: '#6c63ff' },
  headerRight: { display: 'flex', alignItems: 'center', gap: 16 },
  userBadge: { fontSize: 14, color: '#aaa' },
  logoutBtn: { background: 'transparent', border: '1px solid #2a2a4a', borderRadius: 6, padding: '6px 14px', color: '#aaa', cursor: 'pointer', fontSize: 13 },
  main: { maxWidth: 1100, margin: '0 auto', padding: '24px 20px' },
  flash: { borderRadius: 8, padding: '12px 16px', marginBottom: 16, border: '1px solid', fontSize: 14 },
  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 },
  statCard: { background: '#1a1a2e', borderRadius: 12, padding: '16px 20px', border: '1px solid #2a2a4a' },
  statNum: { fontSize: 28, fontWeight: 800, lineHeight: 1 },
  statLabel: { fontSize: 13, color: '#666', marginTop: 4 },
  controls: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' },
  filters: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  filterInput: { background: '#1a1a2e', border: '1px solid #2a2a4a', borderRadius: 8, padding: '9px 12px', color: '#eee', fontSize: 13 },
  addBtn: { background: '#6c63ff', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 20px', fontWeight: 600, cursor: 'pointer', fontSize: 14 },
  cancelBtn: { background: 'transparent', color: '#aaa', border: '1px solid #2a2a4a', borderRadius: 8, padding: '10px 20px', cursor: 'pointer', fontSize: 14 },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 },
  modal: { background: '#1a1a2e', borderRadius: 16, padding: 32, width: 440, border: '1px solid #2a2a4a' },
  modalTitle: { margin: '0 0 20px', fontSize: 20, fontWeight: 700 },
  modalForm: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: { background: '#0f0f1a', border: '1px solid #2a2a4a', borderRadius: 8, padding: '11px 14px', color: '#eee', fontSize: 14, width: '100%', boxSizing: 'border-box' },
  taskGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 },
  taskCard: { background: '#1a1a2e', borderRadius: 12, padding: 20, border: '1px solid #2a2a4a' },
  taskTop: { display: 'flex', gap: 8, marginBottom: 12 },
  badge: { fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: '0.5px' },
  taskTitle: { margin: '0 0 8px', fontSize: 16, fontWeight: 600, color: '#fff' },
  taskDesc: { margin: '0 0 8px', fontSize: 13, color: '#888', lineHeight: 1.5 },
  taskMeta: { margin: '0 0 4px', fontSize: 12, color: '#666' },
  taskActions: { display: 'flex', gap: 8, marginTop: 16 },
  editBtn: { background: '#6c63ff22', color: '#6c63ff', border: '1px solid #6c63ff44', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600 },
  deleteBtn: { background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', borderRadius: 6, padding: '6px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600 },
  empty: { textAlign: 'center', color: '#555', padding: '60px 0', fontSize: 16 },
};

export default Dashboard;
