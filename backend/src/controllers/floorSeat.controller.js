const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');

const toNumber = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};

const toFloat = (value) => {
  const n = Number.parseFloat(value || 0);
  return Number.isNaN(n) ? 0 : n;
};

const mapSeat = (seat) => ({
  id: seat.id,
  zone_id: seat.zoneId,
  zone_label: seat.zone?.label || null,
  floor_plan_id: seat.zone?.floorPlanId || null,
  department_id: seat.zone?.departmentId || null,
  department_name: seat.zone?.department?.name || null,
  department_code: seat.zone?.department?.code || null,
  employee_id: seat.employeeId,
  employee_name: seat.employee ? `${seat.employee.firstName} ${seat.employee.lastName}` : null,
  employee_code: seat.employee?.employeeCode || null,
  label: seat.label,
  x: seat.x,
  y: seat.y,
  status: seat.status,
  created_at: seat.createdAt,
  updated_at: seat.updatedAt,
});

const ensureAssignableEmployee = async (zone, employeeId) => {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      companyId: true,
      departmentId: true,
      isActive: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!employee || !employee.isActive) {
    return { error: 'Employee not found or inactive.' };
  }

  if (employee.companyId !== zone.floorPlan.companyId) {
    return { error: 'Employee must belong to the same company as the floor plan.' };
  }

  if (zone.departmentId && employee.departmentId !== zone.departmentId) {
    return { error: 'Employee must belong to the same department as this zone.' };
  }

  return { employee };
};

const buildIssuedMaterialsSummary = async (employeeId) => {
  const txnAgg = await prisma.transaction.groupBy({
    by: ['materialId', 'type'],
    where: {
      employeeId,
      type: { in: ['issue', 'return'] },
      materialId: { not: null },
    },
    _sum: { quantity: true },
    _count: { id: true },
    _max: { createdAt: true },
  });

  const materialIds = [...new Set(txnAgg.map((row) => row.materialId).filter(Boolean))];
  if (materialIds.length === 0) {
    return {
      issued_materials: [],
      issued_total_quantity: 0,
      returned_total_quantity: 0,
      net_held_quantity: 0,
      has_low_stock: false,
    };
  }

  const [materials, stockRows] = await Promise.all([
    prisma.material.findMany({
      where: { id: { in: materialIds } },
      select: { id: true, name: true, sku: true, unit: true },
    }),
    prisma.stock.findMany({
      where: { materialId: { in: materialIds } },
      select: { materialId: true, quantity: true, minimumStock: true },
    }),
  ]);

  const materialMap = new Map(materials.map((material) => [material.id, material]));

  const lowStockMaterialIds = new Set();
  for (const stock of stockRows) {
    const quantity = toFloat(stock.quantity);
    const minimum = toFloat(stock.minimumStock);
    if (quantity <= minimum) {
      lowStockMaterialIds.add(stock.materialId);
    }
  }

  const byMaterial = {};
  let issuedTotalQuantity = 0;
  let returnedTotalQuantity = 0;

  for (const row of txnAgg) {
    const materialId = row.materialId;
    if (!materialId) continue;

    if (!byMaterial[materialId]) {
      byMaterial[materialId] = {
        material_id: materialId,
        material_name: materialMap.get(materialId)?.name || null,
        material_sku: materialMap.get(materialId)?.sku || null,
        unit: materialMap.get(materialId)?.unit || null,
        issued_quantity: 0,
        returned_quantity: 0,
        net_quantity: 0,
        issue_transaction_count: 0,
        return_transaction_count: 0,
        last_activity_at: null,
        low_stock: lowStockMaterialIds.has(materialId),
      };
    }

    const quantity = toFloat(row._sum.quantity);

    if (row.type === 'issue') {
      byMaterial[materialId].issued_quantity += quantity;
      byMaterial[materialId].issue_transaction_count = row._count.id;
      issuedTotalQuantity += quantity;
    }

    if (row.type === 'return') {
      byMaterial[materialId].returned_quantity += quantity;
      byMaterial[materialId].return_transaction_count = row._count.id;
      returnedTotalQuantity += quantity;
    }

    if (
      !byMaterial[materialId].last_activity_at ||
      (row._max.createdAt && row._max.createdAt > byMaterial[materialId].last_activity_at)
    ) {
      byMaterial[materialId].last_activity_at = row._max.createdAt || null;
    }
  }

  const issuedMaterials = Object.values(byMaterial)
    .map((row) => ({
      ...row,
      net_quantity: row.issued_quantity - row.returned_quantity,
    }))
    .sort((a, b) => b.issued_quantity - a.issued_quantity);

  return {
    issued_materials: issuedMaterials,
    issued_total_quantity: issuedTotalQuantity,
    returned_total_quantity: returnedTotalQuantity,
    net_held_quantity: issuedTotalQuantity - returnedTotalQuantity,
    has_low_stock: issuedMaterials.some((item) => item.low_stock),
  };
};

exports.create = async (req, res, next) => {
  try {
    const zoneId = toNumber(req.body.zone_id, 0);
    if (!zoneId) return res.status(400).json({ error: 'zone_id is required.' });

    const zone = await prisma.floorZone.findUnique({
      where: { id: zoneId },
      include: {
        department: { select: { id: true, name: true, code: true } },
        floorPlan: { select: { id: true, companyId: true } },
      },
    });

    if (!zone) return res.status(404).json({ error: 'Zone not found.' });

    const employeeId =
      req.body.employee_id === null ||
      req.body.employee_id === undefined ||
      req.body.employee_id === ''
        ? null
        : toNumber(req.body.employee_id, null);

    if (employeeId) {
      const validation = await ensureAssignableEmployee(zone, employeeId);
      if (validation.error) return res.status(400).json({ error: validation.error });
    }

    const seat = await prisma.floorSeat.create({
      data: {
        zoneId,
        employeeId,
        label: String(req.body.label || '').trim(),
        x: toNumber(req.body.x, 0),
        y: toNumber(req.body.y, 0),
        status: req.body.status ? String(req.body.status) : employeeId ? 'occupied' : 'empty',
      },
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    });

    await auditLog(req.user.id, 'CREATE', 'floor_seat', String(seat.id), null, seat, req);

    res.status(201).json({ message: 'Seat created.', seat: mapSeat(seat) });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);

    const existing = await prisma.floorSeat.findUnique({
      where: { id },
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            floorPlan: { select: { id: true, companyId: true } },
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    });

    if (!existing) return res.status(404).json({ error: 'Seat not found.' });

    const data = {};

    if (req.body.label !== undefined) data.label = String(req.body.label).trim();
    if (req.body.x !== undefined) data.x = toNumber(req.body.x, existing.x);
    if (req.body.y !== undefined) data.y = toNumber(req.body.y, existing.y);
    if (req.body.status !== undefined) data.status = String(req.body.status);

    if (req.body.employee_id !== undefined) {
      const employeeId =
        req.body.employee_id === null || req.body.employee_id === ''
          ? null
          : toNumber(req.body.employee_id, null);

      if (employeeId) {
        const validation = await ensureAssignableEmployee(existing.zone, employeeId);
        if (validation.error) return res.status(400).json({ error: validation.error });
      }

      data.employeeId = employeeId;
      if (!data.status) data.status = employeeId ? 'occupied' : 'empty';
    }

    const updated = await prisma.floorSeat.update({
      where: { id },
      data,
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    });

    await auditLog(req.user.id, 'UPDATE', 'floor_seat', String(id), existing, updated, req);

    res.json({ message: 'Seat updated.', seat: mapSeat(updated) });
  } catch (err) {
    next(err);
  }
};

exports.assign = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);

    const seat = await prisma.floorSeat.findUnique({
      where: { id },
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            floorPlan: { select: { id: true, companyId: true } },
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    });

    if (!seat) return res.status(404).json({ error: 'Seat not found.' });

    const employeeId =
      req.body.employee_id === null ||
      req.body.employee_id === undefined ||
      req.body.employee_id === ''
        ? null
        : toNumber(req.body.employee_id, null);

    if (employeeId) {
      const validation = await ensureAssignableEmployee(seat.zone, employeeId);
      if (validation.error) return res.status(400).json({ error: validation.error });
    }

    const updated = await prisma.floorSeat.update({
      where: { id },
      data: {
        employeeId,
        status: employeeId ? 'occupied' : 'empty',
      },
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        },
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
          },
        },
      },
    });

    await auditLog(req.user.id, 'ASSIGN', 'floor_seat', String(id), seat, updated, req);

    res.json({ message: 'Seat assignment updated.', seat: mapSeat(updated) });
  } catch (err) {
    next(err);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);

    const existing = await prisma.floorSeat.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Seat not found.' });

    await prisma.floorSeat.delete({ where: { id } });
    await auditLog(req.user.id, 'DELETE', 'floor_seat', String(id), existing, null, req);

    res.json({ message: 'Seat deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.getMaterials = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);

    const seat = await prisma.floorSeat.findUnique({
      where: { id },
      include: {
        zone: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            floorPlan: {
              select: {
                id: true,
                companyId: true,
                company: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            departmentId: true,
          },
        },
      },
    });

    if (!seat) return res.status(404).json({ error: 'Seat not found.' });

    if (!seat.employeeId || !seat.employee) {
      return res.json({
        seat: mapSeat(seat),
        employee: null,
        issued_material_count: 0,
        issued_total_quantity: 0,
        returned_total_quantity: 0,
        net_held_quantity: 0,
        has_low_stock: false,
        issued_materials: [],
      });
    }

    const summary = await buildIssuedMaterialsSummary(seat.employeeId);

    res.json({
      seat: mapSeat(seat),
      employee: {
        id: seat.employee.id,
        employee_code: seat.employee.employeeCode,
        first_name: seat.employee.firstName,
        last_name: seat.employee.lastName,
        department_id: seat.employee.departmentId,
      },
      issued_material_count: summary.issued_materials.length,
      issued_total_quantity: summary.issued_total_quantity,
      returned_total_quantity: summary.returned_total_quantity,
      net_held_quantity: summary.net_held_quantity,
      has_low_stock: summary.has_low_stock,
      issued_materials: summary.issued_materials,
    });
  } catch (err) {
    next(err);
  }
};
