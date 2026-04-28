const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/departments
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 50,
      search,
      show_archived,
      company_id,
      sort_by = 'name',
      sort_order = 'asc',
    } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;

    let where = {};
    if (show_archived === 'true') {
      where.isActive = false;
    } else {
      where.isActive = true;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (company_id) {
      where.companyId = parseInt(company_id);
    }

    const sortMap = {
      name: { name: sort_order === 'desc' ? 'desc' : 'asc' },
      code: { code: sort_order === 'desc' ? 'desc' : 'asc' },
      created_at: { createdAt: sort_order === 'desc' ? 'desc' : 'asc' },
      company_name: { company: { name: sort_order === 'desc' ? 'desc' : 'asc' } },
    };
    const orderBy = sortMap[sort_by] || sortMap.name;

    const [total, departments] = await Promise.all([
      prisma.department.count({ where }),
      prisma.department.findMany({
        where,
        include: {
          company: { select: { id: true, name: true, code: true } },
          _count: { select: { transactions: true, employees: { where: { isActive: true } } } },
        },
        orderBy,
        skip,
        take: lim,
      }),
    ]);

    const rows = departments.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      company_id: d.companyId,
      company_name: d.company?.name || null,
      company_code: d.company?.code || null,
      description: d.description,
      is_active: d.isActive,
      created_at: d.createdAt,
      updated_at: d.updatedAt,
      transaction_count: d._count.transactions,
      employee_count: d._count.employees,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/departments/:id
exports.getById = async (req, res, next) => {
  try {
    const d = await prisma.department.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        company: { select: { id: true, name: true, code: true } },
        _count: { select: { transactions: true, employees: { where: { isActive: true } } } },
      },
    });
    if (!d) return res.status(404).json({ error: 'Department not found.' });

    res.json({
      id: d.id,
      name: d.name,
      code: d.code,
      company_id: d.companyId,
      company_name: d.company?.name || null,
      company_code: d.company?.code || null,
      description: d.description,
      is_active: d.isActive,
      created_at: d.createdAt,
      updated_at: d.updatedAt,
      transaction_count: d._count.transactions,
      employee_count: d._count.employees,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/departments
exports.create = async (req, res, next) => {
  try {
    const { name, code, company_id, description } = req.body;

    const company = await prisma.company.findUnique({ where: { id: parseInt(company_id) } });
    if (!company) return res.status(400).json({ error: 'Company not found.' });

    const department = await prisma.department.create({
      data: { name, code: code.toUpperCase(), companyId: parseInt(company_id), description },
    });
    await auditLog(req.user.id, 'CREATE', 'department', department.id, null, department, req);
    res.status(201).json({ message: 'Department created.', department });
  } catch (err) {
    next(err);
  }
};

// PUT /api/departments/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, code, company_id, description, is_active } = req.body;

    const existing = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Department not found.' });

    const data = {};
    if (name !== undefined) data.name = name;
    if (code !== undefined) data.code = code.toUpperCase();
    if (company_id !== undefined)
      data.companyId = company_id === null ? null : parseInt(company_id);
    if (description !== undefined) data.description = description;
    if (is_active !== undefined) data.isActive = is_active;

    const updated = await prisma.department.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'department', id, existing, updated, req);
    res.json({ message: 'Department updated.', department: updated });
  } catch (err) {
    next(err);
  }
};

// GET /api/departments/:id/details
exports.getDetails = async (req, res, next) => {
  try {
    const deptId = parseInt(req.params.id);
    const dept = await prisma.department.findUnique({
      where: { id: deptId },
      include: {
        company: { select: { id: true, name: true, code: true } },
        _count: { select: { transactions: true, employees: { where: { isActive: true } } } },
      },
    });
    if (!dept) return res.status(404).json({ error: 'Department not found.' });

    // Aggregate issued materials for this department
    const issuedMaterials = await prisma.transaction.groupBy({
      by: ['materialId', 'employeeId'],
      where: { departmentId: deptId, type: 'issue' },
      _sum: { quantity: true },
      _count: { id: true },
      _max: { createdAt: true },
    });

    const materialIds = issuedMaterials.map((r) => r.materialId).filter(Boolean);
    const materials = await prisma.material.findMany({
      where: { id: { in: materialIds } },
      select: { id: true, name: true, sku: true, unit: true, unitPrice: true },
    });
    const matMap = {};
    for (const m of materials) matMap[m.id] = m;

    const employeeIds = [...new Set(issuedMaterials.map((r) => r.employeeId).filter(Boolean))];
    const issuedEmployees =
      employeeIds.length > 0
        ? await prisma.employee.findMany({
            where: { id: { in: employeeIds } },
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          })
        : [];
    const employeeMap = {};
    for (const e of issuedEmployees) employeeMap[e.id] = e;

    const materialRows = issuedMaterials
      .map((r) => ({
        material_id: r.materialId,
        material_name: matMap[r.materialId]?.name || null,
        sku: matMap[r.materialId]?.sku || null,
        unit: matMap[r.materialId]?.unit || null,
        employee_id: r.employeeId || null,
        employee_name: r.employeeId
          ? `${employeeMap[r.employeeId]?.firstName || ''} ${employeeMap[r.employeeId]?.lastName || ''}`.trim() ||
            null
          : null,
        employee_code: r.employeeId ? employeeMap[r.employeeId]?.employeeCode || null : null,
        total_issued: parseFloat(r._sum.quantity || 0),
        transaction_count: r._count.id,
        last_issued: r._max.createdAt,
      }))
      .sort((a, b) => b.total_issued - a.total_issued);

    // Recent transactions (issues) to this department
    const recentTxns = await prisma.transaction.findMany({
      where: { departmentId: deptId, type: 'issue' },
      select: {
        id: true,
        quantity: true,
        createdAt: true,
        material: { select: { name: true, sku: true, unit: true } },
        performer: { select: { id: true, firstName: true, lastName: true, email: true } },
        employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const txnRows = recentTxns.map((t) => ({
      id: t.id,
      quantity: parseFloat(t.quantity),
      created_at: t.createdAt,
      material_name: t.material?.name || null,
      material_sku: t.material?.sku || null,
      unit: t.material?.unit || null,
      performer_name: t.performer ? t.performer.firstName + ' ' + t.performer.lastName : null,
      performer_email: t.performer?.email || null,
      employee_id: t.employee?.id || null,
      employee_code: t.employee?.employeeCode || null,
      employee_name: t.employee ? `${t.employee.firstName} ${t.employee.lastName}` : null,
    }));

    const employees = await prisma.employee.findMany({
      where: { departmentId: deptId, isActive: true },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        email: true,
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    res.json({
      id: dept.id,
      name: dept.name,
      code: dept.code,
      company_id: dept.companyId,
      company_name: dept.company?.name || null,
      company_code: dept.company?.code || null,
      description: dept.description,
      is_active: dept.isActive,
      created_at: dept.createdAt,
      updated_at: dept.updatedAt,
      transaction_count: dept._count.transactions,
      employee_count: dept._count.employees,
      employees: employees.map((e) => ({
        id: e.id,
        employee_code: e.employeeCode,
        first_name: e.firstName,
        last_name: e.lastName,
        email: e.email || null,
      })),
      issued_materials: materialRows,
      recent_transactions: txnRows,
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/departments/:id  (soft-delete)
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const dept = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!dept) return res.status(404).json({ error: 'Department not found.' });

    const txnCount = await prisma.transaction.count({
      where: { departmentId: parseInt(id) },
    });

    if (txnCount > 0) {
      return res.status(400).json({
        error: `This department has ${txnCount} transaction${txnCount > 1 ? 's' : ''} in the system. Departments with transaction history cannot be archived to preserve audit integrity.`,
      });
    }

    await prisma.department.update({
      where: { id: parseInt(id) },
      data: { isActive: false },
    });

    await auditLog(req.user.id, 'ARCHIVE', 'department', id, dept, null, req);
    res.json({ message: 'Department archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/departments/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const dept = await prisma.department.findUnique({ where: { id: parseInt(id) } });
    if (!dept) return res.status(404).json({ error: 'Department not found.' });

    const updated = await prisma.department.update({
      where: { id: parseInt(id) },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'department', id, dept, updated, req);
    res.json({ message: 'Department restored.' });
  } catch (err) {
    next(err);
  }
};
