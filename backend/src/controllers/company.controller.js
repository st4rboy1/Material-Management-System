const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/companies
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, search, show_archived } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;

    const where = {};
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

    const [total, companies] = await Promise.all([
      prisma.company.count({ where }),
      prisma.company.findMany({
        where,
        include: {
          _count: { select: { departments: true, employees: { where: { isActive: true } } } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = companies.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      description: c.description,
      is_active: c.isActive,
      created_at: c.createdAt,
      updated_at: c.updatedAt,
      department_count: c._count.departments,
      employee_count: c._count.employees,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/companies/:id
exports.getById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const company = await prisma.company.findUnique({
      where: { id },
      include: {
        departments: {
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        },
        _count: { select: { departments: true, employees: { where: { isActive: true } } } },
      },
    });

    if (!company) return res.status(404).json({ error: 'Company not found.' });

    const departmentIds = company.departments.map((d) => d.id);

    let issuedTotalQuantity = 0;
    let returnedTotalQuantity = 0;
    let issuedMaterials = [];

    if (departmentIds.length > 0) {
      const txnAgg = await prisma.transaction.groupBy({
        by: ['materialId', 'employeeId', 'type'],
        where: {
          departmentId: { in: departmentIds },
          type: { in: ['issue', 'return'] },
          materialId: { not: null },
        },
        _sum: { quantity: true },
        _count: { id: true },
        _max: { createdAt: true },
      });

      const materialIds = [...new Set(txnAgg.map((r) => r.materialId).filter(Boolean))];
      const materials =
        materialIds.length > 0
          ? await prisma.material.findMany({
              where: { id: { in: materialIds } },
              select: { id: true, name: true, sku: true, unit: true },
            })
          : [];

      const materialMap = {};
      for (const m of materials) materialMap[m.id] = m;

      const employeeIds = [...new Set(txnAgg.map((r) => r.employeeId).filter(Boolean))];
      const employees =
        employeeIds.length > 0
          ? await prisma.employee.findMany({
              where: { id: { in: employeeIds } },
              select: { id: true, firstName: true, lastName: true, employeeCode: true },
            })
          : [];
      const employeeMap = {};
      for (const e of employees) employeeMap[e.id] = e;

      const rowsByMaterial = {};
      for (const row of txnAgg) {
        const rowKey = `${row.materialId || 0}:${row.employeeId || 0}`;
        const quantity = parseFloat(row._sum.quantity || 0);
        if (!rowsByMaterial[rowKey]) {
          rowsByMaterial[rowKey] = {
            material_id: row.materialId,
            material_name: materialMap[row.materialId]?.name || null,
            material_sku: materialMap[row.materialId]?.sku || null,
            unit: materialMap[row.materialId]?.unit || null,
            employee_id: row.employeeId || null,
            employee_name: row.employeeId
              ? `${employeeMap[row.employeeId]?.firstName || ''} ${employeeMap[row.employeeId]?.lastName || ''}`.trim() ||
                null
              : null,
            employee_code: row.employeeId
              ? employeeMap[row.employeeId]?.employeeCode || null
              : null,
            issued_quantity: 0,
            returned_quantity: 0,
            net_quantity: 0,
            issue_transaction_count: 0,
            return_transaction_count: 0,
            last_activity_at: null,
          };
        }

        if (row.type === 'issue') {
          rowsByMaterial[rowKey].issued_quantity += quantity;
          rowsByMaterial[rowKey].issue_transaction_count += row._count.id;
          issuedTotalQuantity += quantity;
        }

        if (row.type === 'return') {
          rowsByMaterial[rowKey].returned_quantity += quantity;
          rowsByMaterial[rowKey].return_transaction_count += row._count.id;
          returnedTotalQuantity += quantity;
        }

        if (
          !rowsByMaterial[rowKey].last_activity_at ||
          (row._max.createdAt && row._max.createdAt > rowsByMaterial[rowKey].last_activity_at)
        ) {
          rowsByMaterial[rowKey].last_activity_at = row._max.createdAt || null;
        }
      }

      issuedMaterials = Object.values(rowsByMaterial)
        .map((r) => ({
          ...r,
          net_quantity: r.issued_quantity - r.returned_quantity,
        }))
        .sort((a, b) => b.issued_quantity - a.issued_quantity);
    }

    const netHeldQuantity = issuedTotalQuantity - returnedTotalQuantity;

    res.json({
      id: company.id,
      name: company.name,
      code: company.code,
      description: company.description,
      is_active: company.isActive,
      created_at: company.createdAt,
      updated_at: company.updatedAt,
      department_count: company._count.departments,
      employee_count: company._count.employees,
      issued_total_quantity: issuedTotalQuantity,
      returned_total_quantity: returnedTotalQuantity,
      net_held_quantity: netHeldQuantity,
      issued_material_count: issuedMaterials.length,
      departments: company.departments.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
      })),
      issued_materials: issuedMaterials,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/companies
exports.create = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;

    const company = await prisma.company.create({
      data: {
        name,
        code: code.toUpperCase(),
        description,
      },
    });

    await auditLog(req.user.id, 'CREATE', 'company', company.id, null, company, req);
    res.status(201).json({ message: 'Company created.', company });
  } catch (err) {
    next(err);
  }
};

// PUT /api/companies/:id
exports.update = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Company not found.' });

    const { name, code, description, is_active } = req.body;
    const data = {};
    if (name !== undefined) data.name = name;
    if (code !== undefined) data.code = code.toUpperCase();
    if (description !== undefined) data.description = description;
    if (is_active !== undefined) data.isActive = is_active;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    const updated = await prisma.company.update({ where: { id }, data });
    await auditLog(req.user.id, 'UPDATE', 'company', id, existing, updated, req);

    res.json({ message: 'Company updated.', company: updated });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/companies/:id
exports.archive = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Company not found.' });

    // Check for active departments and employees
    const activeDeptCount = await prisma.department.count({
      where: { companyId: id, isActive: true },
    });
    const activeEmpCount = await prisma.employee.count({
      where: { companyId: id, isActive: true },
    });

    // If either has active records, build comprehensive error message
    if (activeDeptCount > 0 || activeEmpCount > 0) {
      const errors = [];
      if (activeDeptCount > 0) {
        errors.push(`${activeDeptCount} active department${activeDeptCount > 1 ? 's' : ''}`);
      }
      if (activeEmpCount > 0) {
        errors.push(`${activeEmpCount} active employee${activeEmpCount > 1 ? 's' : ''}`);
      }
      return res.status(400).json({
        error: `This company has ${errors.join(' and ')}. Please archive them before archiving the company.`,
      });
    }

    await prisma.company.update({ where: { id }, data: { isActive: false } });
    await auditLog(req.user.id, 'ARCHIVE', 'company', id, existing, null, req);

    res.json({ message: 'Company archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/companies/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await prisma.company.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Company not found.' });

    const updated = await prisma.company.update({ where: { id }, data: { isActive: true } });
    await auditLog(req.user.id, 'RESTORE', 'company', id, existing, updated, req);

    res.json({ message: 'Company restored.' });
  } catch (err) {
    next(err);
  }
};
