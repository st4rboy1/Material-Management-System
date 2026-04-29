const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

const toNumber = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};

const toFloat = (value) => {
  const n = Number.parseFloat(value || 0);
  return Number.isNaN(n) ? 0 : n;
};

const buildArchivedPlanName = (name, id) => {
  const suffix = ` [archived-${id}-${Date.now().toString().slice(-6)}]`;
  const maxBaseLength = Math.max(1, 150 - suffix.length);
  const base = String(name || 'Floor Plan').slice(0, maxBaseLength);
  return `${base}${suffix}`;
};

const extractOriginalPlanName = (archivedName) => {
  // Remove the [archived-id-timestamp] suffix
  const match = archivedName.match(/^(.+?)\s*\[archived-\d+-\d+\]$/);
  return match ? match[1].trim() : archivedName;
};

const mapSeat = (seat, hasLowStock = false) => ({
  id: seat.id,
  zone_id: seat.zoneId,
  employee_id: seat.employeeId,
  employee_name: seat.employee ? `${seat.employee.firstName} ${seat.employee.lastName}` : null,
  employee_code: seat.employee?.employeeCode || null,
  label: seat.label,
  x: seat.x,
  y: seat.y,
  status: seat.status,
  has_low_stock: hasLowStock,
  created_at: seat.createdAt,
  updated_at: seat.updatedAt,
});

const mapZone = (zone, seatLowStockMap = {}) => {
  const seats = (zone.seats || []).map((seat) => mapSeat(seat, !!seatLowStockMap[seat.id]));

  return {
    id: zone.id,
    floor_plan_id: zone.floorPlanId,
    department_id: zone.departmentId,
    department_name: zone.department?.name || null,
    department_code: zone.department?.code || null,
    label: zone.label,
    x: zone.x,
    y: zone.y,
    width: zone.width,
    height: zone.height,
    color: zone.color,
    seat_count: seats.length,
    occupied_count: seats.filter((seat) => !!seat.employee_id).length,
    seats,
    created_at: zone.createdAt,
    updated_at: zone.updatedAt,
  };
};

const mapPlanSummary = (plan) => ({
  id: plan.id,
  company_id: plan.companyId,
  company_name: plan.company?.name || null,
  company_code: plan.company?.code || null,
  name: plan.name,
  floor: plan.floor,
  width: plan.width,
  height: plan.height,
  bg_image_url: plan.bgImageUrl,
  is_active: plan.isActive,
  zone_count: plan._count?.zones || 0,
  created_at: plan.createdAt,
  updated_at: plan.updatedAt,
});

const mapPlanDetails = (plan, seatLowStockMap = {}) => ({
  id: plan.id,
  company_id: plan.companyId,
  company_name: plan.company?.name || null,
  company_code: plan.company?.code || null,
  name: plan.name,
  floor: plan.floor,
  width: plan.width,
  height: plan.height,
  bg_image_url: plan.bgImageUrl,
  is_active: plan.isActive,
  created_at: plan.createdAt,
  updated_at: plan.updatedAt,
  zones: (plan.zones || [])
    .slice()
    .sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y))
    .map((zone) => ({
      ...mapZone(
        {
          ...zone,
          seats: (zone.seats || []).slice().sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y)),
        },
        seatLowStockMap,
      ),
    })),
});

const buildSeatLowStockMap = async (seats) => {
  const seatLowStockMap = {};
  if (!seats || seats.length === 0) return seatLowStockMap;

  const employeeIds = [...new Set(seats.map((seat) => seat.employeeId).filter(Boolean))];
  if (employeeIds.length === 0) return seatLowStockMap;

  const txnRows = await prisma.transaction.groupBy({
    by: ['employeeId', 'materialId', 'type'],
    where: {
      employeeId: { in: employeeIds },
      materialId: { not: null },
      type: { in: ['issue', 'return'] },
    },
    _sum: { quantity: true },
  });

  const netByEmployeeMaterial = new Map();

  for (const row of txnRows) {
    const employeeId = row.employeeId;
    const materialId = row.materialId;
    if (!employeeId || !materialId) continue;

    const key = `${employeeId}-${materialId}`;
    const qty = toFloat(row._sum.quantity);
    const delta = row.type === 'issue' ? qty : -qty;
    netByEmployeeMaterial.set(key, (netByEmployeeMaterial.get(key) || 0) + delta);
  }

  const heldMaterialIds = new Set();
  for (const [key, net] of netByEmployeeMaterial.entries()) {
    if (net <= 0) continue;
    const materialId = Number.parseInt(key.split('-')[1], 10);
    if (!Number.isNaN(materialId)) heldMaterialIds.add(materialId);
  }

  if (heldMaterialIds.size === 0) return seatLowStockMap;

  const stockRows = await prisma.stock.findMany({
    where: { materialId: { in: [...heldMaterialIds] } },
    select: { materialId: true, quantity: true, minimumStock: true },
  });

  const lowStockMaterialIds = new Set();
  for (const stock of stockRows) {
    const quantity = toFloat(stock.quantity);
    const minimum = toFloat(stock.minimumStock);
    if (quantity <= minimum) lowStockMaterialIds.add(stock.materialId);
  }

  const employeeLowStock = new Set();
  for (const [key, net] of netByEmployeeMaterial.entries()) {
    if (net <= 0) continue;
    const parts = key.split('-');
    const employeeId = Number.parseInt(parts[0], 10);
    const materialId = Number.parseInt(parts[1], 10);
    if (!Number.isNaN(employeeId) && lowStockMaterialIds.has(materialId)) {
      employeeLowStock.add(employeeId);
    }
  }

  for (const seat of seats) {
    if (seat.employeeId && employeeLowStock.has(seat.employeeId)) {
      seatLowStockMap[seat.id] = true;
    }
  }

  return seatLowStockMap;
};

const parseLayoutBody = (zones) =>
  zones.map((zone) => ({
    label: String(zone.label || '').trim(),
    department_id:
      zone.department_id === null || zone.department_id === undefined || zone.department_id === ''
        ? null
        : toNumber(zone.department_id, null),
    x: toNumber(zone.x, 0),
    y: toNumber(zone.y, 0),
    width: toNumber(zone.width, 160),
    height: toNumber(zone.height, 120),
    color: zone.color ? String(zone.color) : null,
    seats: Array.isArray(zone.seats)
      ? zone.seats.map((seat) => ({
          label: String(seat.label || '').trim(),
          x: toNumber(seat.x, 0),
          y: toNumber(seat.y, 0),
          status: seat.status ? String(seat.status) : 'empty',
          employee_id:
            seat.employee_id === null || seat.employee_id === undefined || seat.employee_id === ''
              ? null
              : toNumber(seat.employee_id, null),
        }))
      : [],
  }));

const validateLayoutRelations = async (companyId, zones) => {
  const departmentIds = [...new Set(zones.map((zone) => zone.department_id).filter(Boolean))];

  if (departmentIds.length > 0) {
    const departments = await prisma.department.findMany({
      where: {
        id: { in: departmentIds },
        companyId,
        isActive: true,
      },
      select: { id: true },
    });

    if (departments.length !== departmentIds.length) {
      return 'One or more zones reference an invalid department for this company.';
    }
  }

  const employeeIds = [
    ...new Set(
      zones
        .flatMap((zone) => zone.seats || [])
        .map((seat) => seat.employee_id)
        .filter(Boolean),
    ),
  ];

  if (employeeIds.length === 0) return null;

  const employees = await prisma.employee.findMany({
    where: {
      id: { in: employeeIds },
      companyId,
      isActive: true,
    },
    select: { id: true, departmentId: true },
  });

  if (employees.length !== employeeIds.length) {
    return 'One or more seats reference an inactive or invalid employee for this company.';
  }

  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));

  for (const zone of zones) {
    if (!zone.department_id) continue;
    for (const seat of zone.seats) {
      if (!seat.employee_id) continue;
      const employee = employeeMap.get(seat.employee_id);
      if (!employee || employee.departmentId !== zone.department_id) {
        return 'Assigned employee must belong to the same department as the zone.';
      }
    }
  }

  return null;
};

exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      company_id,
      show_archived_only,
      sort_by = 'created_at',
      sort_order = 'desc',
    } = req.query;

    const pg = Math.max(toNumber(page, 1), 1);
    const lim = Math.min(Math.max(toNumber(limit, 20), 1), 200);
    const skip = (pg - 1) * lim;

    const where = {};
    if (company_id) where.companyId = toNumber(company_id, 0);
    if (search) where.name = { contains: String(search), mode: 'insensitive' };

    // Filter by active/archived status: show only active by default, or only archived if show_archived_only=true
    where.isActive = show_archived_only === 'true' ? false : true;

    const sortMap = {
      created_at: 'createdAt',
      updated_at: 'updatedAt',
      name: 'name',
      floor: 'floor',
    };

    const sortField = sortMap[sort_by] || 'createdAt';
    const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

    const [total, floorPlans] = await Promise.all([
      prisma.floorPlan.count({ where }),
      prisma.floorPlan.findMany({
        where,
        include: {
          company: { select: { id: true, name: true, code: true } },
          _count: { select: { zones: true } },
        },
        orderBy: { [sortField]: sortDirection },
        skip,
        take: lim,
      }),
    ]);

    res.json(formatPaginationResponse(floorPlans.map(mapPlanSummary), total, pg, lim));
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);

    const floorPlan = await prisma.floorPlan.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        zones: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            seats: {
              include: {
                employee: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    employeeCode: true,
                    departmentId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!floorPlan) return res.status(404).json({ error: 'Floor plan not found.' });

    const allSeats = floorPlan.zones.flatMap((zone) => zone.seats || []);
    const seatLowStockMap = await buildSeatLowStockMap(allSeats);

    res.json(mapPlanDetails(floorPlan, seatLowStockMap));
  } catch (err) {
    next(err);
  }
};

exports.getSeats = async (req, res, next) => {
  try {
    const floorPlanId = toNumber(req.params.id, 0);

    const floorPlan = await prisma.floorPlan.findUnique({
      where: { id: floorPlanId },
      select: { id: true },
    });

    if (!floorPlan) return res.status(404).json({ error: 'Floor plan not found.' });

    const seats = await prisma.floorSeat.findMany({
      where: { zone: { floorPlanId } },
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
            departmentId: true,
          },
        },
      },
      orderBy: [{ zoneId: 'asc' }, { y: 'asc' }, { x: 'asc' }],
    });

    const seatLowStockMap = await buildSeatLowStockMap(seats);

    const rows = seats.map((seat) => ({
      ...mapSeat(seat, !!seatLowStockMap[seat.id]),
      zone_label: seat.zone.label,
      department_id: seat.zone.departmentId,
      department_name: seat.zone.department?.name || null,
      department_code: seat.zone.department?.code || null,
    }));

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const companyId = toNumber(req.body.company_id, 0);
    const floor = toNumber(req.body.floor, 1);
    const width = toNumber(req.body.width, 1200);
    const height = toNumber(req.body.height, 800);
    const name = String(req.body.name || '').trim();
    const bgImageUrl = req.body.bg_image_url ? String(req.body.bg_image_url) : null;

    if (!name) return res.status(400).json({ error: 'name is required.' });
    if (!companyId) return res.status(400).json({ error: 'company_id is required.' });

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) return res.status(400).json({ error: 'Company not found.' });

    const zones = Array.isArray(req.body.zones) ? parseLayoutBody(req.body.zones) : [];
    const relationError = await validateLayoutRelations(companyId, zones);
    if (relationError) return res.status(400).json({ error: relationError });

    const conflictingPlan = await prisma.floorPlan.findFirst({
      where: {
        companyId,
        name,
      },
      select: {
        id: true,
        isActive: true,
        name: true,
      },
    });

    if (conflictingPlan?.isActive) {
      return res
        .status(409)
        .json({ error: 'A floor plan with this name already exists for this company.' });
    }

    if (conflictingPlan && !conflictingPlan.isActive) {
      const archivedName = buildArchivedPlanName(conflictingPlan.name, conflictingPlan.id);
      await prisma.floorPlan.update({
        where: { id: conflictingPlan.id },
        data: { name: archivedName },
      });
    }

    const floorPlan = await prisma.floorPlan.create({
      data: {
        companyId,
        name,
        floor,
        width,
        height,
        bgImageUrl,
        zones:
          zones.length > 0
            ? {
                create: zones.map((zone) => ({
                  label: zone.label,
                  departmentId: zone.department_id,
                  x: zone.x,
                  y: zone.y,
                  width: zone.width,
                  height: zone.height,
                  color: zone.color,
                  seats:
                    zone.seats.length > 0
                      ? {
                          create: zone.seats.map((seat) => ({
                            label: seat.label,
                            x: seat.x,
                            y: seat.y,
                            status: seat.status,
                            employeeId: seat.employee_id,
                          })),
                        }
                      : undefined,
                })),
              }
            : undefined,
      },
      include: {
        company: { select: { id: true, name: true, code: true } },
        zones: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            seats: {
              include: {
                employee: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    employeeCode: true,
                    departmentId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    await auditLog(
      req.user.id,
      'CREATE',
      'floor_plan',
      String(floorPlan.id),
      null,
      { name: floorPlan.name, company_id: floorPlan.companyId },
      req,
    );

    const allSeats = floorPlan.zones.flatMap((zone) => zone.seats || []);
    const seatLowStockMap = await buildSeatLowStockMap(allSeats);

    res.status(201).json({
      message: 'Floor plan created.',
      floor_plan: mapPlanDetails(floorPlan, seatLowStockMap),
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);
    const existing = await prisma.floorPlan.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Floor plan not found.' });

    const data = {};
    if (req.body.name !== undefined) data.name = String(req.body.name).trim();
    if (req.body.floor !== undefined) data.floor = toNumber(req.body.floor, existing.floor);
    if (req.body.width !== undefined) data.width = toNumber(req.body.width, existing.width);
    if (req.body.height !== undefined) data.height = toNumber(req.body.height, existing.height);
    if (req.body.bg_image_url !== undefined) {
      data.bgImageUrl = req.body.bg_image_url ? String(req.body.bg_image_url) : null;
    }
    if (req.body.is_active !== undefined) data.isActive = !!req.body.is_active;

    if (req.body.company_id !== undefined) {
      const companyId = toNumber(req.body.company_id, 0);
      const company = await prisma.company.findUnique({ where: { id: companyId } });
      if (!company) return res.status(400).json({ error: 'Company not found.' });
      data.companyId = companyId;
    }

    const updated = await prisma.floorPlan.update({
      where: { id },
      data,
      include: {
        company: { select: { id: true, name: true, code: true } },
        zones: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            seats: {
              include: {
                employee: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    employeeCode: true,
                    departmentId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    await auditLog(req.user.id, 'UPDATE', 'floor_plan', String(id), existing, updated, req);

    const allSeats = updated.zones.flatMap((zone) => zone.seats || []);
    const seatLowStockMap = await buildSeatLowStockMap(allSeats);

    res.json({
      message: 'Floor plan updated.',
      floor_plan: mapPlanDetails(updated, seatLowStockMap),
    });
  } catch (err) {
    next(err);
  }
};

exports.updateLayout = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);
    if (!Array.isArray(req.body.zones)) {
      return res.status(400).json({ error: 'zones must be an array.' });
    }

    const existing = await prisma.floorPlan.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Floor plan not found.' });

    const zones = parseLayoutBody(req.body.zones);
    const relationError = await validateLayoutRelations(existing.companyId, zones);
    if (relationError) return res.status(400).json({ error: relationError });

    await prisma.$transaction(async (tx) => {
      await tx.floorSeat.deleteMany({ where: { zone: { floorPlanId: id } } });
      await tx.floorZone.deleteMany({ where: { floorPlanId: id } });

      for (const zone of zones) {
        await tx.floorZone.create({
          data: {
            floorPlanId: id,
            departmentId: zone.department_id,
            label: zone.label,
            x: zone.x,
            y: zone.y,
            width: zone.width,
            height: zone.height,
            color: zone.color,
            seats:
              zone.seats.length > 0
                ? {
                    create: zone.seats.map((seat) => ({
                      label: seat.label,
                      x: seat.x,
                      y: seat.y,
                      status: seat.status,
                      employeeId: seat.employee_id,
                    })),
                  }
                : undefined,
          },
        });
      }
    });

    const updated = await prisma.floorPlan.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, code: true } },
        zones: {
          include: {
            department: { select: { id: true, name: true, code: true } },
            seats: {
              include: {
                employee: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    employeeCode: true,
                    departmentId: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    await auditLog(
      req.user.id,
      'UPDATE_LAYOUT',
      'floor_plan',
      String(id),
      null,
      { zone_count: zones.length },
      req,
    );

    const allSeats = updated.zones.flatMap((zone) => zone.seats || []);
    const seatLowStockMap = await buildSeatLowStockMap(allSeats);

    res.json({
      message: 'Floor plan layout updated.',
      floor_plan: mapPlanDetails(updated, seatLowStockMap),
    });
  } catch (err) {
    next(err);
  }
};

exports.archive = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);
    const existing = await prisma.floorPlan.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Floor plan not found.' });

    const archivedName = buildArchivedPlanName(existing.name, id);

    await prisma.floorPlan.update({
      where: { id },
      data: { isActive: false, name: archivedName },
    });

    await auditLog(
      req.user.id,
      'ARCHIVE',
      'floor_plan',
      String(id),
      existing,
      { is_active: false, name: archivedName },
      req,
    );

    res.json({ message: 'Floor plan archived.' });
  } catch (err) {
    next(err);
  }
};

exports.restore = async (req, res, next) => {
  try {
    const id = toNumber(req.params.id, 0);
    const existing = await prisma.floorPlan.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Floor plan not found.' });
    if (existing.isActive) return res.status(400).json({ error: 'Floor plan is already active.' });

    // Extract the original name from the archived name
    const restoredName = extractOriginalPlanName(existing.name);

    // Check if a plan with the original name already exists
    const conflict = await prisma.floorPlan.findFirst({
      where: {
        companyId: existing.companyId,
        name: restoredName,
        isActive: true,
      },
    });

    // If there's a conflict, append a suffix
    let finalName = restoredName;
    if (conflict) {
      const suffix = ` (restored-${Date.now().toString().slice(-6)})`;
      const maxBaseLength = Math.max(1, 150 - suffix.length);
      finalName = `${restoredName.slice(0, maxBaseLength)}${suffix}`;
    }

    await prisma.floorPlan.update({
      where: { id },
      data: { isActive: true, name: finalName },
    });

    await auditLog(
      req.user.id,
      'RESTORE',
      'floor_plan',
      String(id),
      existing,
      { is_active: true, name: finalName },
      req,
    );

    res.json({ message: 'Floor plan restored.' });
  } catch (err) {
    next(err);
  }
};
