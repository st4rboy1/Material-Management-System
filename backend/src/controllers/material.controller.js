const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

// Helper: Format a Material with its Stock records for API response
const formatMaterialResponse = (material) => {
  return {
    id: material.id,
    name: material.name,
    description: material.description,
    sku: material.sku,
    barcode: material.barcode,
    category_id: material.categoryId,
    supplier_id: material.supplierId,
    receiving_warehouse_id: material.receivingWarehouseId,
    unit: material.unit,
    unit_price: material.unitPrice,
    image_url: material.imageUrl,
    is_active: material.isActive,
    created_at: material.createdAt,
    updated_at: material.updatedAt,
    purchase_unit: material.purchaseUnit ?? null,
    conversion_factor: material.conversionFactor ? Number(material.conversionFactor) : null,
    category_name: material.category?.name,
    supplier_name: material.supplier?.name,
    receiving_warehouse_name: material.receivingWarehouse?.name,
  };
};

// Helper: Format a Stock record with warehouse info
const formatStockResponse = (stock) => {
  return {
    id: stock.id,
    material_id: stock.materialId,
    warehouse_id: stock.warehouseId,
    quantity: Number(stock.quantity),
    minimum_stock: Number(stock.minimumStock),
    maximum_stock: stock.maximumStock ? Number(stock.maximumStock) : null,
    reorder_point: stock.reorderPoint ? Number(stock.reorderPoint) : null,
    warehouse_location: stock.warehouseLocation,
    is_active: stock.isActive,
    created_at: stock.createdAt,
    updated_at: stock.updatedAt,
    warehouse_name: stock.warehouse?.name,
    is_low_stock: Number(stock.quantity) <= Number(stock.minimumStock),
  };
};

// GET /api/materials
// Returns one row per material (with or without warehouses)
// If material has no stocks assigned: returns one row with null warehouse fields
// If material has stocks assigned: returns one row per stock assignment
// Filters available: search, category_id, supplier_id, low_stock, show_archived
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      category_id,
      supplier_id,
      low_stock,
      show_archived,
      grouped,
      sort_by = 'created_at',
      sort_order = 'desc',
    } = req.query;

    // SECURITY: Validate pagination limit (prevent DoS)
    const MAX_LIMIT = 500;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    let limitNum = Math.min(parseInt(limit, 10) || 20, MAX_LIMIT);
    if (limitNum < 1) limitNum = 20;

    const skip = (pageNum - 1) * limitNum;
    const direction = sort_order === 'asc' ? 'asc' : 'desc';

    // In grouped mode, quantity sorting is not allowed because quantity is a stock-level field.
    // If user tries to sort by quantity in grouped mode, default to created_at.
    const groupedMode = grouped === 'true';
    const effectiveSortBy = groupedMode && sort_by === 'quantity' ? 'created_at' : sort_by;

    // Map API sort fields to Prisma Material model fields.
    // Quantity is stock-row-level and must be sorted after rows are flattened (detailed mode only).
    // DO NOT include 'quantity' here - it will be handled separately in JavaScript.
    const materialSortFieldMap = {
      created_at: 'createdAt',
      createdAt: 'createdAt',
      updated_at: 'updatedAt',
      updatedAt: 'updatedAt',
      name: 'name',
      sku: 'sku',
      unit_price: 'unitPrice',
      unitPrice: 'unitPrice',
    };
    const materialOrderField = materialSortFieldMap[effectiveSortBy] || 'createdAt';

    // Build Material filter
    let materialWhere = {};
    // When showing archived, fetch all materials (don't filter by isActive)
    // because active materials might have archived stock locations
    if (show_archived !== 'true') {
      materialWhere.isActive = true;
    }
    if (search) {
      materialWhere.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category_id) materialWhere.categoryId = parseInt(category_id);
    if (supplier_id) materialWhere.supplierId = parseInt(supplier_id);

    // Fetch all materials (not stocks) with their stock relationship
    const allMaterials = await prisma.material.findMany({
      where: materialWhere,
      include: {
        category: true,
        supplier: true,
        receivingWarehouse: true,
        stock: {
          where: show_archived === 'true' ? undefined : { isActive: true },
          include: { warehouse: true },
          orderBy: [{ warehouseId: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: {
        [materialOrderField]: direction,
      },
    });

    const mapMaterialRows = (material) => {
      const materialData = formatMaterialResponse(material);

      if (material.stock.length === 0) {
        return [
          {
            ...materialData,
            id: material.id,
            material_id: material.id,
            stock_id: null,
            warehouse_id: null,
            warehouse_name: null,
            quantity: null,
            minimum_stock: null,
            maximum_stock: null,
            reorder_point: null,
            warehouse_location: null,
            is_active: material.isActive,
            is_low_stock: false,
          },
        ];
      }

      return material.stock.map((stock) => {
        const stockData = formatStockResponse(stock);
        return {
          ...materialData,
          ...stockData,
          stock_id: stock.id,
          id: material.id,
          material_id: material.id,
          // Use stock's isActive for row-level filtering (archived locations)
          is_active: stock.isActive,
        };
      });
    };

    // Grouped mode must paginate by material, not by flattened stock rows,
    // so one material never appears split across pages.
    if (groupedMode && effectiveSortBy !== 'quantity') {
      let materialRows = allMaterials;

      if (low_stock === 'true') {
        materialRows = materialRows.filter(
          (material) =>
            Array.isArray(material.stock) &&
            material.stock.some((stock) => Number(stock.quantity) <= Number(stock.minimumStock)),
        );
      }

      const total = materialRows.length;
      const pagedMaterials = materialRows.slice(skip, skip + limitNum);
      const pagedRows = pagedMaterials.flatMap(mapMaterialRows);

      // Filter by is_active at row level (stock.isActive takes precedence)
      const filteredPagedRows = pagedRows.filter((row) =>
        show_archived === 'true' ? row.is_active === false : row.is_active !== false,
      );

      return res.json(formatPaginationResponse(filteredPagedRows, total, pageNum, limitNum));
    }

    // Build rows: if material has no stocks, create one row with null warehouse fields
    // If material has stocks, create one row per stock
    let allRows = [];
    for (const material of allMaterials) {
      allRows.push(...mapMaterialRows(material));
    }

    // Filter low stock in JS if needed
    let filteredRows = allRows;
    filteredRows = filteredRows.filter((row) =>
      show_archived === 'true' ? row.is_active === false : row.is_active !== false,
    );
    if (low_stock === 'true') {
      filteredRows = filteredRows.filter(
        (row) =>
          row.is_low_stock === true ||
          (row.quantity !== null && Number(row.quantity) <= Number(row.minimum_stock)),
      );
    }

    // Quantity sorting only works in detailed mode
    if (!groupedMode && sort_by === 'quantity') {
      filteredRows = [...filteredRows].sort((a, b) => {
        const aQty = a.quantity === null || a.quantity === undefined ? null : Number(a.quantity);
        const bQty = b.quantity === null || b.quantity === undefined ? null : Number(b.quantity);

        if (aQty === null && bQty === null) return 0;
        if (aQty === null) return 1;
        if (bQty === null) return -1;

        return direction === 'asc' ? aQty - bQty : bQty - aQty;
      });
    }

    const total = filteredRows.length;
    const paginatedRows = filteredRows.slice(skip, skip + limitNum);

    res.json(formatPaginationResponse(paginatedRows, total, pageNum, limitNum));
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/:id
// Returns Material with all related Stock records
// Note: Only returns active (isActive: true) materials by default, matching getAll behavior
exports.getById = async (req, res, next) => {
  try {
    const materialId = parseInt(req.params.id);

    // Defensive check: ensure ID is valid
    if (isNaN(materialId)) {
      return res.status(400).json({ error: 'Invalid material ID. Must be a number.' });
    }

    const m = await prisma.material.findUnique({
      where: { id: materialId },
      include: {
        category: true,
        supplier: true,
        receivingWarehouse: true,
        stock: {
          include: { warehouse: true },
        },
      },
    });

    // Defensive check: material not found
    if (!m) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    // Defensive check: material.id is null/undefined (should never happen but be safe)
    if (!m.id) {
      console.error('[getById] Material returned from DB has null/undefined id:', m);
      return res.status(500).json({ error: 'Invalid material data returned from database.' });
    }

    // Filter check: only return active materials (matching getAll behavior)
    if (!m.isActive) {
      console.warn(`[getById] Attempt to fetch inactive material ID ${materialId}`);
      return res.status(404).json({ error: 'Material not found.' });
    }

    const material = formatMaterialResponse(m);
    const stocks = m.stock.map(formatStockResponse);

    res.json({
      ...material,
      stocks,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/materials
// Creates Material with optional warehouse_stocks array
// warehouse_stocks: [{warehouse_id, quantity, minimum_stock, maximum_stock, reorder_point, warehouse_location}, ...]
exports.create = async (req, res, next) => {
  try {
    const {
      name,
      description,
      sku,
      barcode,
      category_id,
      supplier_id,
      unit,
      unit_price,
      image_url,
      purchase_unit,
      conversion_factor,
      receiving_warehouse_id,
      warehouse_stocks,
    } = req.body;

    // Validate warehouse_stocks: at least one is required
    if (!Array.isArray(warehouse_stocks) || warehouse_stocks.length === 0) {
      return res.status(400).json({ error: 'At least one warehouse stock is required' });
    }

    // Validate receiving_warehouse_id if provided
    let receivingWarehouse = null;
    if (receiving_warehouse_id) {
      receivingWarehouse = await prisma.warehouse.findUnique({
        where: { id: parseInt(receiving_warehouse_id) },
      });
      if (!receivingWarehouse) {
        return res.status(400).json({ error: 'Receiving warehouse not found' });
      }
    }

    // Create Material first (without warehouse/stock fields)
    const material = await prisma.material.create({
      data: {
        name,
        description,
        sku,
        barcode,
        unit,
        unitPrice: unit_price !== undefined && unit_price !== '' ? parseFloat(unit_price) : 0,
        imageUrl: image_url,
        categoryId: category_id ? parseInt(category_id) : undefined,
        supplierId: supplier_id ? parseInt(supplier_id) : undefined,
        receivingWarehouseId: receiving_warehouse_id ? parseInt(receiving_warehouse_id) : undefined,
        purchaseUnit: purchase_unit || undefined,
        conversionFactor:
          conversion_factor !== undefined && conversion_factor !== ''
            ? parseFloat(conversion_factor)
            : undefined,
      },
      include: {
        category: true,
        supplier: true,
        receivingWarehouse: true,
      },
    });

    // Create Stock records from warehouse_stocks (now required)
    let stocks = [];
    for (const ws of warehouse_stocks) {
      const stock = await prisma.stock.create({
        data: {
          materialId: material.id,
          warehouseId: parseInt(ws.warehouse_id),
          quantity: ws.quantity !== undefined && ws.quantity !== '' ? parseFloat(ws.quantity) : 0,
          minimumStock:
            ws.minimum_stock !== undefined && ws.minimum_stock !== ''
              ? parseFloat(ws.minimum_stock)
              : 0,
          maximumStock:
            ws.maximum_stock !== undefined && ws.maximum_stock !== ''
              ? parseFloat(ws.maximum_stock)
              : undefined,
          reorderPoint:
            ws.reorder_point !== undefined && ws.reorder_point !== ''
              ? parseFloat(ws.reorder_point)
              : undefined,
          warehouseLocation: ws.warehouse_location,
        },
        include: { warehouse: true },
      });
      stocks.push(stock);
    }

    await auditLog(req.user.id, 'CREATE', 'material', material.id, null, material, req);

    const materialData = formatMaterialResponse(material);
    const stocksData = stocks.map(formatStockResponse);

    res.status(201).json({
      message: 'Material created.',
      material: {
        ...materialData,
        stocks: stocksData,
      },
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id
// Updates Material fields only (name, description, sku, barcode, category, supplier, unit, unit_price, purchase_unit, conversion_factor, image_url, receiving_warehouse_id, is_active)
// Note: Stock records should be updated via PATCH /api/materials/:id/stock/:stock_id (separate endpoint)
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.material.findUnique({
      where: { id: parseInt(id) },
      include: { category: true, supplier: true, receivingWarehouse: true },
    });
    if (!existing) return res.status(404).json({ error: 'Material not found.' });

    // Only allow updating Material fields (NOT warehouse/stock fields)
    const allowedFields = {
      name: 'name',
      description: 'description',
      sku: 'sku',
      barcode: 'barcode',
      category_id: 'categoryId',
      supplier_id: 'supplierId',
      receiving_warehouse_id: 'receivingWarehouseId',
      unit: 'unit',
      unit_price: 'unitPrice',
      image_url: 'imageUrl',
      purchase_unit: 'purchaseUnit',
      conversion_factor: 'conversionFactor',
      is_active: 'isActive',
    };

    const intFields = new Set(['categoryId', 'supplierId', 'receivingWarehouseId']);
    const floatFields = new Set(['unitPrice', 'conversionFactor']);
    const boolFields = new Set(['isActive']);

    const data = {};
    for (const [bodyKey, prismaKey] of Object.entries(allowedFields)) {
      if (req.body[bodyKey] === undefined) continue;
      const val = req.body[bodyKey];
      if (intFields.has(prismaKey)) {
        data[prismaKey] = val !== null && val !== '' ? parseInt(val) : null;
      } else if (floatFields.has(prismaKey)) {
        data[prismaKey] = val !== null && val !== '' ? parseFloat(val) : null;
      } else if (boolFields.has(prismaKey)) {
        data[prismaKey] = Boolean(val);
      } else {
        data[prismaKey] = val;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    const updated = await prisma.material.update({
      where: { id: parseInt(id) },
      data,
      include: { category: true, supplier: true, receivingWarehouse: true },
    });

    await auditLog(req.user.id, 'UPDATE', 'material', id, existing, updated, req);

    const materialData = formatMaterialResponse(updated);
    res.json({ message: 'Material updated.', material: materialData });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/materials/:id/stock/:stock_id
// Updates stock settings for a specific material + warehouse stock record
exports.updateStock = async (req, res, next) => {
  try {
    const materialId = parseInt(req.params.id, 10);
    const stockId = parseInt(req.params.stock_id, 10);

    if (isNaN(materialId) || isNaN(stockId)) {
      return res.status(400).json({ error: 'Invalid material or stock ID.' });
    }

    const existingStock = await prisma.stock.findFirst({
      where: {
        id: stockId,
        materialId,
      },
      include: { warehouse: true },
    });

    if (!existingStock) {
      return res.status(404).json({ error: 'Stock record not found for this material.' });
    }

    const data = {};
    if (req.body.minimum_stock !== undefined) {
      data.minimumStock = parseFloat(req.body.minimum_stock);
    }
    if (req.body.maximum_stock !== undefined) {
      data.maximumStock =
        req.body.maximum_stock === null || req.body.maximum_stock === ''
          ? null
          : parseFloat(req.body.maximum_stock);
    }
    if (req.body.reorder_point !== undefined) {
      data.reorderPoint =
        req.body.reorder_point === null || req.body.reorder_point === ''
          ? null
          : parseFloat(req.body.reorder_point);
    }
    if (req.body.warehouse_location !== undefined) {
      data.warehouseLocation = req.body.warehouse_location;
    }

    const nextMinimum =
      data.minimumStock !== undefined ? data.minimumStock : Number(existingStock.minimumStock);
    const nextMaximum =
      data.maximumStock !== undefined
        ? data.maximumStock
        : existingStock.maximumStock !== null && existingStock.maximumStock !== undefined
          ? Number(existingStock.maximumStock)
          : null;
    const nextReorder =
      data.reorderPoint !== undefined
        ? data.reorderPoint
        : existingStock.reorderPoint !== null && existingStock.reorderPoint !== undefined
          ? Number(existingStock.reorderPoint)
          : null;

    if (nextMaximum !== null && nextMaximum !== undefined && nextMaximum < nextMinimum) {
      return res.status(400).json({
        error: 'maximum_stock must be greater than or equal to minimum_stock.',
      });
    }
    if (nextReorder !== null && nextReorder !== undefined && nextReorder < nextMinimum) {
      return res.status(400).json({
        error: 'reorder_point must be greater than or equal to minimum_stock.',
      });
    }
    if (
      nextMaximum !== null &&
      nextMaximum !== undefined &&
      nextReorder !== null &&
      nextReorder !== undefined &&
      nextReorder > nextMaximum
    ) {
      return res.status(400).json({
        error: 'reorder_point must be less than or equal to maximum_stock.',
      });
    }

    const updatedStock = await prisma.stock.update({
      where: { id: stockId },
      data,
      include: { warehouse: true },
    });

    await auditLog(
      req.user.id,
      'UPDATE',
      'stock',
      stockId,
      formatStockResponse(existingStock),
      formatStockResponse(updatedStock),
      req,
    );

    res.json({
      message: 'Stock settings updated.',
      stock: formatStockResponse(updatedStock),
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/materials/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({ error: 'Invalid material ID. Must be a number.' });
    }

    const requestedStockId = req.query.stock_id ? parseInt(req.query.stock_id, 10) : null;
    const requestedWarehouseId = req.query.warehouse_id
      ? parseInt(req.query.warehouse_id, 10)
      : null;

    if (requestedStockId || requestedWarehouseId) {
      const stock = requestedStockId
        ? await prisma.stock.findUnique({ where: { id: requestedStockId } })
        : await prisma.stock.findFirst({
            where: {
              materialId: parsedId,
              warehouseId: requestedWarehouseId,
            },
          });

      if (!stock || stock.materialId !== parsedId) {
        return res.status(404).json({ error: 'Stock location not found.' });
      }

      await prisma.stock.update({
        where: { id: stock.id },
        data: { isActive: false },
      });

      const remainingActiveStocks = await prisma.stock.count({
        where: { materialId: parsedId, isActive: true },
      });

      if (remainingActiveStocks === 0) {
        await prisma.material.update({
          where: { id: parsedId },
          data: { isActive: false },
        });
      }

      await auditLog(req.user.id, 'ARCHIVE', 'stock', String(stock.id), null, null, req);
      return res.json({ message: 'Location archived.' });
    }

    try {
      await prisma.material.update({
        where: { id: parsedId },
        data: { isActive: false },
      });
      await prisma.stock.updateMany({
        where: { materialId: parsedId },
        data: { isActive: false },
      });
    } catch (err) {
      if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Material not found.' });
      }
      throw err;
    }

    await auditLog(req.user.id, 'ARCHIVE', 'material', id, null, null, req);
    res.json({ message: 'Material archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({ error: 'Invalid material ID. Must be a number.' });
    }

    const requestedStockId = req.query.stock_id ? parseInt(req.query.stock_id, 10) : null;
    const requestedWarehouseId = req.query.warehouse_id
      ? parseInt(req.query.warehouse_id, 10)
      : null;

    if (requestedStockId || requestedWarehouseId) {
      const stock = requestedStockId
        ? await prisma.stock.findUnique({ where: { id: requestedStockId } })
        : await prisma.stock.findFirst({
            where: {
              materialId: parsedId,
              warehouseId: requestedWarehouseId,
            },
          });

      if (!stock || stock.materialId !== parsedId) {
        return res.status(404).json({ error: 'Stock location not found.' });
      }

      await prisma.stock.update({
        where: { id: stock.id },
        data: { isActive: true },
      });

      await prisma.material.update({
        where: { id: parsedId },
        data: { isActive: true },
      });

      await auditLog(req.user.id, 'RESTORE', 'stock', String(stock.id), null, null, req);
      return res.json({ message: 'Location restored.' });
    }

    const material = await prisma.material.findUnique({ where: { id: parsedId } });
    if (!material) return res.status(404).json({ error: 'Material not found.' });

    const updated = await prisma.material.update({
      where: { id: parsedId },
      data: { isActive: true },
    });

    await prisma.stock.updateMany({
      where: { materialId: parsedId },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'material', id, material, updated, req);
    res.json({ message: 'Material restored.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/low-stock
// Returns Stock records where quantity <= minimumStock with material and warehouse info
exports.getLowStock = async (req, res, next) => {
  try {
    const lowStockRecords = await prisma.stock.findMany({
      where: {
        material: { isActive: true },
        isActive: true,
      },
      include: {
        material: {
          include: { category: true, supplier: true },
        },
        warehouse: true,
      },
      orderBy: [{ materialId: 'asc' }, { warehouseId: 'asc' }],
    });

    // Filter and sort by stock ratio (quantity / minimumStock)
    const filtered = lowStockRecords
      .filter((s) => Number(s.quantity) <= Number(s.minimumStock))
      .sort((a, b) => {
        const ratioA =
          Number(a.minimumStock) === 0 ? 0 : Number(a.quantity) / Number(a.minimumStock);
        const ratioB =
          Number(b.minimumStock) === 0 ? 0 : Number(b.quantity) / Number(b.minimumStock);
        return ratioA - ratioB;
      });

    // Format response: expand stock records with material info
    const rows = filtered.map((s) => {
      const material = formatMaterialResponse(s.material);
      const stock = formatStockResponse(s);
      return {
        ...material,
        ...stock,
      };
    });

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/barcode/:barcode
// Returns Material with all related Stock records
exports.getByBarcode = async (req, res, next) => {
  try {
    const m = await prisma.material.findUnique({
      where: { barcode: req.params.barcode },
      include: {
        category: true,
        supplier: true,
        stock: {
          include: { warehouse: true },
        },
      },
    });
    if (!m) return res.status(404).json({ error: 'Material not found for this barcode.' });

    const material = formatMaterialResponse(m);
    const stocks = m.stock.map(formatStockResponse);

    res.json({
      ...material,
      stocks,
    });
  } catch (err) {
    next(err);
  }
};
