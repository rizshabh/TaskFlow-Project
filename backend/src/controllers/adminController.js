const pool = require('../config/db');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

// GET /api/v1/admin/users
const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    const values = [];
    let idx = 1;

    if (role) { conditions.push(`role = $${idx++}`); values.push(role); }
    if (search) {
      conditions.push(`(name ILIKE $${idx} OR email ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(`SELECT COUNT(*) FROM users ${where}`, values);
    const total = parseInt(countResult.rows[0].count);

    values.push(limit, offset);
    const result = await pool.query(
      `SELECT id, name, email, role, is_active, created_at FROM users
       ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
      values
    );

    return paginatedResponse(res, result.rows, total, page, limit, 'Users retrieved');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/users/:id/toggle-status
const toggleUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return errorResponse(res, 'Cannot deactivate your own account', 400);
    }

    const result = await pool.query(
      `UPDATE users SET is_active = NOT is_active WHERE id = $1
       RETURNING id, name, email, role, is_active`,
      [id]
    );

    if (!result.rows[0]) return errorResponse(res, 'User not found', 404);
    return successResponse(res, result.rows[0], 'User status updated');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/users/:id/role
const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return errorResponse(res, 'Invalid role', 400);
    }

    const result = await pool.query(
      `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role`,
      [role, id]
    );

    if (!result.rows[0]) return errorResponse(res, 'User not found', 404);
    return successResponse(res, result.rows[0], 'User role updated');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/stats
const getDashboardStats = async (req, res, next) => {
  try {
    const [users, tasks, tasksByStatus] = await Promise.all([
      pool.query('SELECT COUNT(*) as total, SUM(CASE WHEN is_active THEN 1 ELSE 0 END) as active FROM users'),
      pool.query('SELECT COUNT(*) as total FROM tasks'),
      pool.query('SELECT status, COUNT(*) as count FROM tasks GROUP BY status'),
    ]);

    return successResponse(res, {
      users: {
        total: parseInt(users.rows[0].total),
        active: parseInt(users.rows[0].active),
      },
      tasks: {
        total: parseInt(tasks.rows[0].total),
        byStatus: tasksByStatus.rows.reduce((acc, row) => {
          acc[row.status] = parseInt(row.count);
          return acc;
        }, {}),
      },
    }, 'Dashboard stats retrieved');
  } catch (err) {
    next(err);
  }
};

module.exports = { getAllUsers, toggleUserStatus, updateUserRole, getDashboardStats };
