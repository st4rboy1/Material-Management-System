const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/suppliers
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, is_active, sort_by = 'name', sort_order = 'asc' } = req.query;
    const skip = (page - 1) * limit;
    const supplierSortMap = { name: 'name', code: 'code', rating: 'rating', created_at: 'createdAt' };
    const supplierSortField = supplierSortMap[sort_by] || 'name';
    const where = {};
    if (is_active !== 'false') where.isActive = true;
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

    const rows = suppliers.map(s => ({
      id: s.id, name: s.name, code: s.code,
      contact_person: s.contactPerson, email: s.email, phone: s.phone,
      address: s.address, city: s.city, state: s.state, country: s.country,
      website: s.website, tax_id: s.taxId, payment_terms: s.paymentTerms,
      rating: s.rating, is_active: s.isActive, notes: s.notes,
      created_at: s.createdAt, updated_at: s.updatedAt,
      material_count: s._count.materials,
    }));

    res.json(formatPaginationResponse(rows, total, parseInt(page), parseInt(limit)));
  } catch (err) { next(err); }
};

// GET /api/suppliers/:id
exports.getById = async (req, res, next) => {
  try {
    const s = await prisma.supplier.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!s) return res.status(404).json({ error: 'Supplier not found.' });
    res.json({
      id: s.id, name: s.name, code: s.code,
      contact_person: s.contactPerson, email: s.email, phone: s.phone,
      address: s.address, city: s.city, state: s.state, country: s.country,
      website: s.website, tax_id: s.taxId, payment_terms: s.paymentTerms,
      rating: s.rating, is_active: s.isActive, notes: s.notes,
      created_at: s.createdAt, updated_at: s.updatedAt,
    });
  } catch (err) { next(err); }
};

// POST /api/suppliers
exports.create = async (req, res, next) => {
  try {
    const { name, code, contact_person, email, phone, address, city, state, country,
            website, tax_id, payment_terms, rating, notes } = req.body;
    const supplier = await prisma.supplier.create({
      data: {
        name, code, contactPerson: contact_person, email, phone,
        address, city, state, country: country || 'USA',
        website, taxId: tax_id, paymentTerms: payment_terms,
        rating, notes,
      },
    });
    await auditLog(req.user.id, 'CREATE', 'supplier', supplier.id, null, supplier, req);
    res.status(201).json({ message: 'Supplier created.', supplier });
  } catch (err) { next(err); }
};

// PUT /api/suppliers/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Supplier not found.' });

    const fieldMap = {
      name: 'name', code: 'code', contact_person: 'contactPerson', email: 'email',
      phone: 'phone', address: 'address', city: 'city', state: 'state',
      country: 'country', website: 'website', tax_id: 'taxId',
      payment_terms: 'paymentTerms', rating: 'rating', notes: 'notes', is_active: 'isActive',
    };
    const data = {};
    for (const [k, v] of Object.entries(fieldMap)) {
      if (req.body[k] !== undefined) data[v] = req.body[k];
    }
    if (Object.keys(data).length === 0) return res.status(400).json({ error: 'No fields to update.' });

    const updated = await prisma.supplier.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'supplier', id, existing, updated, req);
    res.json({ message: 'Supplier updated.', supplier: updated });
  } catch (err) { next(err); }
};

// DELETE /api/suppliers/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;
    const matCount = await prisma.material.count({
      where: { supplierId: parseInt(id), isActive: true },
    });
    if (matCount > 0) return res.status(400).json({ error: 'Cannot delete supplier with active materials.' });

    const result = await prisma.supplier.updateMany({
      where: { id: parseInt(id) },
      data: { isActive: false },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Supplier not found.' });

    await auditLog(req.user.id, 'DELETE', 'supplier', id, null, null, req);
    res.json({ message: 'Supplier deleted.' });
  } catch (err) { next(err); }
};
