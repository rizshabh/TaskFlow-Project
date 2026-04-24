const pool = require('../config/db');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

// GET /api/v1/tasks
const getTasks = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, priority, search } = req.query;
    const offset = (page - 1) * limit;
    const isAdmin = req.user.role === 'admin';

    const conditions = [];
    const values = [];
    let idx = 1;

    // Regular users see only their tasks; admins see all
    if (!isAdmin) {
      conditions.push(`t.user_id = $${idx++}`);
      values.push(req.user.id);
    }

    if (status) { conditions.push(`t.status = $${idx++}`); values.push(status); }
    if (priority) { conditions.push(`t.priority = $${idx++}`); values.push(priority); }
    if (search) {
      conditions.push(`(t.title ILIKE $${idx} OR t.description ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM tasks t ${where}`,
      values
    );
    const total = parseInt(countResult.rows[0].count);

    const dataValues = [...values, limit, offset];
    const result = await pool.query(
      `SELECT t.*, u.name as user_name, u.email as user_email
       FROM tasks t
       JOIN users u ON t.user_id = u.id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${idx++} OFFSET $${idx}`,
      dataValues
    );

    return paginatedResponse(res, result.rows, total, page, limit, 'Tasks retrieved');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/tasks/:id
const getTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';

    const result = await pool.query(
      `SELECT t.*, u.name as user_name, u.email as user_email
       FROM tasks t JOIN users u ON t.user_id = u.id
       WHERE t.id = $1 ${!isAdmin ? 'AND t.user_id = $2' : ''}`,
      isAdmin ? [id] : [id, req.user.id]
    );

    if (!result.rows[0]) return errorResponse(res, 'Task not found', 404);
    return successResponse(res, result.rows[0], 'Task retrieved');
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/tasks
const createTask = async (req, res, next) => {
  try {
    const { title, description, status, priority, due_date } = req.body;

    const result = await pool.query(
      `INSERT INTO tasks (title, description, status, priority, due_date, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        title.trim(),
        description?.trim() || null,
        status || 'pending',
        priority || 'medium',
        due_date || null,
        req.user.id,
      ]
    );

    return successResponse(res, result.rows[0], 'Task created', 201);
  } catch (err) {
    next(err);
  }
};

// PUT /api/v1/tasks/:id
const updateTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';
    const { title, description, status, priority, due_date } = req.body;

    // Verify ownership
    const existing = await pool.query(
      `SELECT id FROM tasks WHERE id = $1 ${!isAdmin ? 'AND user_id = $2' : ''}`,
      isAdmin ? [id] : [id, req.user.id]
    );
    if (!existing.rows[0]) return errorResponse(res, 'Task not found or access denied', 404);

    const updates = [];
    const values = [];
    let idx = 1;

    if (title !== undefined) { updates.push(`title = $${idx++}`); values.push(title.trim()); }
    if (description !== undefined) { updates.push(`description = $${idx++}`); values.push(description?.trim() || null); }
    if (status !== undefined) { updates.push(`status = $${idx++}`); values.push(status); }
    if (priority !== undefined) { updates.push(`priority = $${idx++}`); values.push(priority); }
    if (due_date !== undefined) { updates.push(`due_date = $${idx++}`); values.push(due_date || null); }

    if (updates.length === 0) return errorResponse(res, 'No fields to update', 400);

    values.push(id);
    const result = await pool.query(
      `UPDATE tasks SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );

    return successResponse(res, result.rows[0], 'Task updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/tasks/:id
const deleteTask = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';

    const result = await pool.query(
      `DELETE FROM tasks WHERE id = $1 ${!isAdmin ? 'AND user_id = $2' : ''} RETURNING id`,
      isAdmin ? [id] : [id, req.user.id]
    );

    if (!result.rows[0]) return errorResponse(res, 'Task not found or access denied', 404);
    return successResponse(res, null, 'Task deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = { getTasks, getTask, createTask, updateTask, deleteTask };
