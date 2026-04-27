const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

const toEmployeeResponse = (e) => ({
  id: e.id,
  employee_code: e.employeeCode,
  first_name: e.firstName,
  last_name: e.lastName,
  email: e.email,
  phone: e.phone,
  company_id: e.companyId,
  company_name: e.company?.name || null,
  company_code: e.company?.code || null,
  department_id: e.departmentId,
  department_name: e.department?.name || null,
  department_code: e.department?.code || null,
  notes: e.notes,
  is_active: e.isActive,
  created_at: e.createdAt,
  updated_at: e.updatedAt,
});

exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      company_id,
      department_id,
      include_inactive,
      sort_by = 'created_at',
      sort_order = 'desc',
    } = req.query;

    const pg = parseInt(page, 10);
    const lim = parseInt(limit, 10);
    const skip = (pg - 1) * lim;

    const where = {};
    if (include_inactive !== 'true') where.isActive = true;
    if (company_id) where.companyId = parseInt(company_id, 10);
    if (department_id) where.departmentId = parseInt(department_id, 10);
    if (search) {
      where.OR = [
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const sortMap = {
      created_at: 'createdAt',
      updated_at: 'updatedAt',
      first_name: 'firstName',
      last_name: 'lastName',
      employee_code: 'employeeCode',
    };
    const sortField = sortMap[sort_by] || 'createdAt';

    const [total, rows] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        include: {
          company: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
        },
        orderBy: { [sortField]: sort_order === 'asc' ? 'asc' : 'desc' },
        skip,
        take: lim,
      }),
    ]);

    res.json(formatPaginationResponse(rows.map(toEmployeeResponse), total, pg, lim));
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    if (!employee) return res.status(404).json({ error: 'Employee not found.' });
    res.json(toEmployeeResponse(employee));
  } catch (err) {
    next(err);
  }
};

exports.getIssuedMaterials = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const txnAgg = await prisma.transaction.groupBy({
      by: ['materialId', 'type'],
      where: {
        employeeId: id,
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

    let issuedTotalQuantity = 0;
    let returnedTotalQuantity = 0;
    const rowsByMaterial = {};

    for (const row of txnAgg) {
      const materialId = row.materialId;
      if (!rowsByMaterial[materialId]) {
        rowsByMaterial[materialId] = {
          material_id: materialId,
          material_name: materialMap[materialId]?.name || null,
          material_sku: materialMap[materialId]?.sku || null,
          unit: materialMap[materialId]?.unit || null,
          issued_quantity: 0,
          returned_quantity: 0,
          net_quantity: 0,
          issue_transaction_count: 0,
          return_transaction_count: 0,
          last_activity_at: null,
        };
      }

      const quantity = parseFloat(row._sum.quantity || 0);

      if (row.type === 'issue') {
        rowsByMaterial[materialId].issued_quantity += quantity;
        rowsByMaterial[materialId].issue_transaction_count = row._count.id;
        issuedTotalQuantity += quantity;
      }

      if (row.type === 'return') {
        rowsByMaterial[materialId].returned_quantity += quantity;
        rowsByMaterial[materialId].return_transaction_count = row._count.id;
        returnedTotalQuantity += quantity;
      }

      if (
        !rowsByMaterial[materialId].last_activity_at ||
        (row._max.createdAt && row._max.createdAt > rowsByMaterial[materialId].last_activity_at)
      ) {
        rowsByMaterial[materialId].last_activity_at = row._max.createdAt || null;
      }
    }

    const issuedMaterials = Object.values(rowsByMaterial)
      .map((r) => ({
        ...r,
        net_quantity: r.issued_quantity - r.returned_quantity,
      }))
      .sort((a, b) => b.issued_quantity - a.issued_quantity);

    const recentTransactions = await prisma.transaction.findMany({
      where: { employeeId: id, type: { in: ['issue', 'return'] } },
      select: {
        id: true,
        type: true,
        quantity: true,
        createdAt: true,
        notes: true,
        material: { select: { name: true, sku: true, unit: true } },
        department: { select: { id: true, name: true, code: true } },
        performer: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    res.json({
      employee: toEmployeeResponse(employee),
      issued_total_quantity: issuedTotalQuantity,
      returned_total_quantity: returnedTotalQuantity,
      net_held_quantity: issuedTotalQuantity - returnedTotalQuantity,
      issued_material_count: issuedMaterials.length,
      issued_materials: issuedMaterials,
      recent_transactions: recentTransactions.map((t) => ({
        id: t.id,
        type: t.type,
        quantity: parseFloat(t.quantity || 0),
        created_at: t.createdAt,
        notes: t.notes || null,
        material_name: t.material?.name || null,
        material_sku: t.material?.sku || null,
        unit: t.material?.unit || null,
        department_id: t.department?.id || null,
        department_name: t.department?.name || null,
        department_code: t.department?.code || null,
        performer_name: t.performer ? `${t.performer.firstName} ${t.performer.lastName}` : null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.getIssuedMaterials = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const txnAgg = await prisma.transaction.groupBy({
      by: ['materialId', 'type'],
      where: {
        employeeId: id,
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

    let issuedTotalQuantity = 0;
    let returnedTotalQuantity = 0;
    const rowsByMaterial = {};

    for (const row of txnAgg) {
      const materialId = row.materialId;
      if (!rowsByMaterial[materialId]) {
        rowsByMaterial[materialId] = {
          material_id: materialId,
          material_name: materialMap[materialId]?.name || null,
          material_sku: materialMap[materialId]?.sku || null,
          unit: materialMap[materialId]?.unit || null,
          issued_quantity: 0,
          returned_quantity: 0,
          net_quantity: 0,
          issue_transaction_count: 0,
          return_transaction_count: 0,
          last_activity_at: null,
        };
      }

      const quantity = parseFloat(row._sum.quantity || 0);

      if (row.type === 'issue') {
        rowsByMaterial[materialId].issued_quantity += quantity;
        rowsByMaterial[materialId].issue_transaction_count = row._count.id;
        issuedTotalQuantity += quantity;
      }

      if (row.type === 'return') {
        rowsByMaterial[materialId].returned_quantity += quantity;
        rowsByMaterial[materialId].return_transaction_count = row._count.id;
        returnedTotalQuantity += quantity;
      }

      if (
        !rowsByMaterial[materialId].last_activity_at ||
        (row._max.createdAt && row._max.createdAt > rowsByMaterial[materialId].last_activity_at)
      ) {
        rowsByMaterial[materialId].last_activity_at = row._max.createdAt || null;
      }
    }

    const issuedMaterials = Object.values(rowsByMaterial)
      .map((r) => ({
        ...r,
        net_quantity: r.issued_quantity - r.returned_quantity,
      }))
      .sort((a, b) => b.issued_quantity - a.issued_quantity);

    const recentTransactions = await prisma.transaction.findMany({
      where: { employeeId: id, type: { in: ['issue', 'return'] } },
      select: {
        id: true,
        type: true,
        quantity: true,
        createdAt: true,
        notes: true,
        material: { select: { name: true, sku: true, unit: true } },
        department: { select: { id: true, name: true, code: true } },
        performer: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    res.json({
      employee: toEmployeeResponse(employee),
      issued_total_quantity: issuedTotalQuantity,
      returned_total_quantity: returnedTotalQuantity,
      net_held_quantity: issuedTotalQuantity - returnedTotalQuantity,
      issued_material_count: issuedMaterials.length,
      issued_materials: issuedMaterials,
      recent_transactions: recentTransactions.map((t) => ({
        id: t.id,
        type: t.type,
        quantity: parseFloat(t.quantity || 0),
        created_at: t.createdAt,
        notes: t.notes || null,
        material_name: t.material?.name || null,
        material_sku: t.material?.sku || null,
        unit: t.material?.unit || null,
        department_id: t.department?.id || null,
        department_name: t.department?.name || null,
        department_code: t.department?.code || null,
        performer_name: t.performer ? `${t.performer.firstName} ${t.performer.lastName}` : null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.getIssuedMaterials = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const txnAgg = await prisma.transaction.groupBy({
      by: ['materialId', 'type'],
      where: {
        employeeId: id,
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

    let issuedTotalQuantity = 0;
    let returnedTotalQuantity = 0;
    const rowsByMaterial = {};

    for (const row of txnAgg) {
      const materialId = row.materialId;
      if (!rowsByMaterial[materialId]) {
        rowsByMaterial[materialId] = {
          material_id: materialId,
          material_name: materialMap[materialId]?.name || null,
          material_sku: materialMap[materialId]?.sku || null,
          unit: materialMap[materialId]?.unit || null,
          issued_quantity: 0,
          returned_quantity: 0,
          net_quantity: 0,
          issue_transaction_count: 0,
          return_transaction_count: 0,
          last_activity_at: null,
        };
      }

      const quantity = parseFloat(row._sum.quantity || 0);

      if (row.type === 'issue') {
        rowsByMaterial[materialId].issued_quantity += quantity;
        rowsByMaterial[materialId].issue_transaction_count = row._count.id;
        issuedTotalQuantity += quantity;
      }

      if (row.type === 'return') {
        rowsByMaterial[materialId].returned_quantity += quantity;
        rowsByMaterial[materialId].return_transaction_count = row._count.id;
        returnedTotalQuantity += quantity;
      }

      if (
        !rowsByMaterial[materialId].last_activity_at ||
        (row._max.createdAt && row._max.createdAt > rowsByMaterial[materialId].last_activity_at)
      ) {
        rowsByMaterial[materialId].last_activity_at = row._max.createdAt || null;
      }
    }

    const issuedMaterials = Object.values(rowsByMaterial)
      .map((r) => ({
        ...r,
        net_quantity: r.issued_quantity - r.returned_quantity,
      }))
      .sort((a, b) => b.issued_quantity - a.issued_quantity);

    const recentTransactions = await prisma.transaction.findMany({
      where: { employeeId: id, type: { in: ['issue', 'return'] } },
      select: {
        id: true,
        type: true,
        quantity: true,
        createdAt: true,
        notes: true,
        material: { select: { name: true, sku: true, unit: true } },
        department: { select: { id: true, name: true, code: true } },
        performer: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    res.json({
      employee: toEmployeeResponse(employee),
      issued_total_quantity: issuedTotalQuantity,
      returned_total_quantity: returnedTotalQuantity,
      net_held_quantity: issuedTotalQuantity - returnedTotalQuantity,
      issued_material_count: issuedMaterials.length,
      issued_materials: issuedMaterials,
      recent_transactions: recentTransactions.map((t) => ({
        id: t.id,
        type: t.type,
        quantity: parseFloat(t.quantity || 0),
        created_at: t.createdAt,
        notes: t.notes || null,
        material_name: t.material?.name || null,
        material_sku: t.material?.sku || null,
        unit: t.material?.unit || null,
        department_id: t.department?.id || null,
        department_name: t.department?.name || null,
        department_code: t.department?.code || null,
        performer_name: t.performer ? `${t.performer.firstName} ${t.performer.lastName}` : null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { employee_code, first_name, last_name, email, phone, company_id, department_id, notes } =
      req.body;

    const companyId = parseInt(company_id, 10);
    const departmentId = parseInt(department_id, 10);

    const department = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!department) return res.status(400).json({ error: 'Department not found.' });
    if (department.companyId !== companyId) {
      return res.status(400).json({ error: 'Department does not belong to selected company.' });
    }

    const employee = await prisma.employee.create({
      data: {
        employeeCode: employee_code,
        firstName: first_name,
        lastName: last_name,
        email: email || null,
        phone: phone || null,
        companyId,
        departmentId,
        notes: notes || null,
      },
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await auditLog(req.user.id, 'CREATE', 'employee', employee.id, null, employee, req);
    res.status(201).json({ message: 'Employee created.', employee: toEmployeeResponse(employee) });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Employee not found.' });

    const fieldMap = {
      employee_code: 'employeeCode',
      first_name: 'firstName',
      last_name: 'lastName',
      email: 'email',
      phone: 'phone',
      company_id: 'companyId',
      department_id: 'departmentId',
      notes: 'notes',
      is_active: 'isActive',
    };

    const data = {};
    for (const [apiField, dbField] of Object.entries(fieldMap)) {
      if (req.body[apiField] !== undefined) data[dbField] = req.body[apiField];
    }

    if (data.companyId !== undefined) data.companyId = parseInt(data.companyId, 10);
    if (data.departmentId !== undefined) data.departmentId = parseInt(data.departmentId, 10);

    const nextCompanyId = data.companyId !== undefined ? data.companyId : existing.companyId;
    const nextDepartmentId =
      data.departmentId !== undefined ? data.departmentId : existing.departmentId;

    if (nextCompanyId || nextDepartmentId) {
      const department = await prisma.department.findUnique({ where: { id: nextDepartmentId } });
      if (!department) return res.status(400).json({ error: 'Department not found.' });
      if (department.companyId !== nextCompanyId) {
        return res.status(400).json({ error: 'Department does not belong to selected company.' });
      }
    }

    const updated = await prisma.employee.update({
      where: { id },
      data,
      include: {
        company: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await auditLog(req.user.id, 'UPDATE', 'employee', id, existing, updated, req);
    res.json({ message: 'Employee updated.', employee: toEmployeeResponse(updated) });
  } catch (err) {
    next(err);
  }
};

exports.archive = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Employee not found.' });

    // Check for transaction history
    const txnCount = await prisma.transaction.count({
      where: { employeeId: id },
    });
    if (txnCount > 0) {
      return res.status(400).json({
        error: `This employee has ${txnCount} transaction${txnCount > 1 ? 's' : ''} in the system. Employees with transaction history cannot be archived to preserve audit integrity.`,
      });
    }

    const updated = await prisma.employee.update({ where: { id }, data: { isActive: false } });
    await auditLog(req.user.id, 'ARCHIVE', 'employee', id, existing, updated, req);
    res.json({ message: 'Employee archived.' });
  } catch (err) {
    next(err);
  }
};

exports.restore = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Employee not found.' });

    const updated = await prisma.employee.update({ where: { id }, data: { isActive: true } });
    await auditLog(req.user.id, 'RESTORE', 'employee', id, existing, updated, req);
    res.json({ message: 'Employee restored.' });
  } catch (err) {
    next(err);
  }
};
