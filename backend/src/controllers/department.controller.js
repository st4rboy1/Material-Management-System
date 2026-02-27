const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/departments
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, search, include_inactive } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;

    const where = {};
    if (include_inactive !== 'true') where.isActive = true;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, departments] = await Promise.all([
      prisma.department.count({ where }),
      prisma.department.findMany({
        where,
        include: {
          _count: { select: { transactions: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = departments.map(d => ({
      id: d.id,
      name: d.name,
      code: d.code,
      description: d.description,
      is_active: d.isActive,
      created_at: d.createdAt,
      updated_at: d.updatedAt,
      transaction_count: d._count.transactions,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) { next(err); }
};

// GET /api/departments/:id
exports.getById = async (req, res, next) => {
  try {
    const d = await prisma.department.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { _count: { select: { transactions: true } } },
    });
    if (!d) return res.status(404).json({ error: 'Department not found.' });

    res.json({
      id: d.id,
      name: d.name,
      code: d.code,
      description: d.description,
      is_active: d.isActive,
      created_at: d.createdAt,
      updated_at: d.updatedAt,
      transaction_count: d._count.transactions,
    });
  } catch (err) { next(err); }
};

// POST /api/departments
exports.create = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;
    const department = await prisma.department.create({
      data: { name, code: code.toUpperCase(), description },
    });
    await auditLog(req.user.id, 'CREATE', 'department', department.id, null, department, req);
    res.status(201).json({ message: 'Department created.', department });
  } catch (err) { next(err); }
};

// PUT /api/departments/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, description, is_active } = req.body;

    const existing = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Department not found.' });

    const data = {};
    if (name !== undefined) data.name = name;
    if (code !== undefined) data.code = code.toUpperCase();
    if (description !== undefined) data.description = description;
    if (is_active !== undefined) data.isActive = is_active;

    const updated = await prisma.department.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'department', id, existing, updated, req);
    res.json({ message: 'Department updated.', department: updated });
  } catch (err) { next(err); }
};

// DELETE /api/departments/:id  (soft-delete)
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;
    const dept = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!dept) return res.status(404).json({ error: 'Department not found.' });

    const txnCount = await prisma.transaction.count({
      where: { departmentId: parseInt(id) },
    });

    if (txnCount > 0) {
      return res.status(400).json({
        error: `Cannot delete department with ${txnCount} linked transaction(s). Deactivate it instead.`,
      });
    }

    await prisma.department.update({
      where: { id: parseInt(id) },
      data: { isActive: false },
    });

    await auditLog(req.user.id, 'DELETE', 'department', id, dept, null, req);
    res.json({ message: 'Department deactivated.' });
  } catch (err) { next(err); }
};
