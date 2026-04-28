const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/suppliers
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      show_archived,
      sort_by = 'name',
      sort_order = 'asc',
    } = req.query;
    const skip = (page - 1) * limit;
    const supplierSortMap = {
      name: 'name',
      code: 'code',
      rating: 'rating',
      created_at: 'createdAt',
    };
    const supplierSortField = supplierSortMap[sort_by] || 'name';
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
        { contactPerson: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        include: { _count: { select: { materials: { where: { isActive: true } } } } },
        orderBy: { [supplierSortField]: sort_order === 'desc' ? 'desc' : 'asc' },
        skip,
        take: parseInt(limit),
      }),
      prisma.supplier.count({ where }),
    ]);

    const rows = suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      contact_person: s.contactPerson,
      email: s.email,
      phone: s.phone,
      address: s.address,
      city: s.city,
      state: s.state,
      country: s.country,
      website: s.website,
      tax_id: s.taxId,
      payment_terms: s.paymentTerms,
      rating: s.rating,
      is_active: s.isActive,
      notes: s.notes,
      created_at: s.createdAt,
      updated_at: s.updatedAt,
      material_count: s._count.materials,
    }));

    res.json(formatPaginationResponse(rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/suppliers/:id
exports.getById = async (req, res, next) => {
  try {
    const s = await prisma.supplier.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!s) return res.status(404).json({ error: 'Supplier not found.' });
    res.json({
      id: s.id,
      name: s.name,
      code: s.code,
      contact_person: s.contactPerson,
      email: s.email,
      phone: s.phone,
      address: s.address,
      city: s.city,
      state: s.state,
      country: s.country,
      website: s.website,
      tax_id: s.taxId,
      payment_terms: s.paymentTerms,
      rating: s.rating,
      is_active: s.isActive,
      notes: s.notes,
      created_at: s.createdAt,
      updated_at: s.updatedAt,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/suppliers/:id/performance
exports.getPerformance = async (req, res, next) => {
  try {
    const supplierId = parseInt(req.params.id);
    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier) return res.status(404).json({ error: 'Supplier not found.' });

    const pos = await prisma.purchaseOrder.findMany({
      where: { supplierId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        expectedDelivery: true,
        actualDelivery: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const received = pos.filter((p) => p.status === 'received');
    const withExpected = received.filter((p) => p.expectedDelivery && p.actualDelivery);
    const onTime = withExpected.filter(
      (p) => new Date(p.actualDelivery) <= new Date(p.expectedDelivery),
    );
    const avgLeadDays =
      received.length > 0
        ? received.reduce((sum, p) => {
            const days =
              (new Date(p.actualDelivery || p.createdAt) - new Date(p.createdAt)) /
              (1000 * 60 * 60 * 24);
            return sum + days;
          }, 0) / received.length
        : null;
    const totalValue = received.reduce((sum, p) => sum + parseFloat(p.totalAmount), 0);

    res.json({
      supplier_id: supplierId,
      total_orders: pos.length,
      received_orders: received.length,
      pending_orders: pos.filter((p) => p.status === 'pending').length,
      on_time_rate:
        withExpected.length > 0 ? Math.round((onTime.length / withExpected.length) * 100) : null,
      avg_lead_days: avgLeadDays !== null ? Math.round(avgLeadDays * 10) / 10 : null,
      total_received_value: totalValue,
      recent_orders: pos.slice(0, 10).map((p) => ({
        id: p.id,
        order_number: p.orderNumber,
        status: p.status,
        total_amount: parseFloat(p.totalAmount),
        expected_delivery: p.expectedDelivery,
        actual_delivery: p.actualDelivery,
        created_at: p.createdAt,
        on_time:
          p.expectedDelivery && p.actualDelivery
            ? new Date(p.actualDelivery) <= new Date(p.expectedDelivery)
            : null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/suppliers
exports.create = async (req, res, next) => {
  try {
    const {
      name,
      code,
      contact_person,
      email,
      phone,
      address,
      city,
      state,
      country,
      website,
      tax_id,
      payment_terms,
      rating,
      notes,
    } = req.body;
    const supplier = await prisma.supplier.create({
      data: {
        name,
        code,
        contactPerson: contact_person,
        email,
        phone,
        address,
        city,
        state,
        country: country || 'USA',
        website,
        taxId: tax_id,
        paymentTerms: payment_terms,
        rating,
        notes,
      },
    });
    await auditLog(req.user.id, 'CREATE', 'supplier', supplier.id, null, supplier, req);
    res.status(201).json({ message: 'Supplier created.', supplier });
  } catch (err) {
    next(err);
  }
};

// PUT /api/suppliers/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Supplier not found.' });

    const fieldMap = {
      name: 'name',
      code: 'code',
      contact_person: 'contactPerson',
      email: 'email',
      phone: 'phone',
      address: 'address',
      city: 'city',
      state: 'state',
      country: 'country',
      website: 'website',
      tax_id: 'taxId',
      payment_terms: 'paymentTerms',
      rating: 'rating',
      notes: 'notes',
      is_active: 'isActive',
    };
    const data = {};
    for (const [k, v] of Object.entries(fieldMap)) {
      if (req.body[k] !== undefined) data[v] = req.body[k];
    }
    if (Object.keys(data).length === 0)
      return res.status(400).json({ error: 'No fields to update.' });

    const updated = await prisma.supplier.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'supplier', id, existing, updated, req);
    res.json({ message: 'Supplier updated.', supplier: updated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/suppliers/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);

    const matCount = await prisma.material.count({
      where: { supplierId: parsedId, isActive: true },
    });
    if (matCount > 0) {
      return res.status(400).json({
        error: `This supplier has ${matCount} active material${matCount > 1 ? 's' : ''}. Please reassign or archive them before archiving the supplier.`,
      });
    }

    // Check for purchase order history
    const poCount = await prisma.purchaseOrder.count({
      where: { supplierId: parsedId },
    });
    if (poCount > 0) {
      return res.status(400).json({
        error: `This supplier has ${poCount} purchase order${poCount > 1 ? 's' : ''} in the system. Suppliers with purchase order history cannot be archived to preserve audit integrity.`,
      });
    }

    const result = await prisma.supplier.updateMany({
      where: { id: parsedId },
      data: { isActive: false },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Supplier not found.' });

    await auditLog(req.user.id, 'ARCHIVE', 'supplier', id, null, null, req);
    res.json({ message: 'Supplier archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/suppliers/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const supplier = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });
    if (!supplier) return res.status(404).json({ error: 'Supplier not found.' });

    const updated = await prisma.supplier.update({
      where: { id: parseInt(id) },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'supplier', id, supplier, updated, req);
    res.json({ message: 'Supplier restored.' });
  } catch (err) {
    next(err);
  }
};
