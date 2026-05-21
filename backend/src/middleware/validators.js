const { body, param, query } = require('express-validator');
const { validatePasswordAgainstPolicy } = require('../config/passwordPolicy');
const prisma = require('../config/prisma');

const passwordPolicyValidator = (fieldName = 'password') =>
  body(fieldName).custom((value) => {
    const { valid, errors } = validatePasswordAgainstPolicy(value);
    if (!valid) {
      throw new Error(`Password ${errors.join(', ')}`);
    }
    return true;
  });

const isValidFloorPlanBackgroundValue = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;

  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const validators = {
  // Auth validators
  register: [
    body('username')
      .trim()
      .isLength({ min: 3, max: 100 })
      .withMessage('Username must be 3-100 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    passwordPolicyValidator('password'),
    body('first_name').trim().notEmpty().withMessage('First name required'),
    body('last_name').trim().notEmpty().withMessage('Last name required'),
  ],

  login: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').notEmpty().withMessage('Password required'),
  ],

  changePassword: [
    body('current_password').notEmpty().withMessage('Current password is required'),
    passwordPolicyValidator('new_password'),
  ],

  // Material validators
  createMaterial: [
    body('name')
      .trim()
      .isLength({ min: 1, max: 200 })
      .withMessage('Material name required (max 200 chars)'),
    body('sku').trim().isLength({ min: 1, max: 100 }).withMessage('SKU required'),
    body('barcode').optional().trim().isLength({ max: 100 }).withMessage('Barcode max 100 chars'),
    body('description').optional().trim(),
    body('image_url')
      .optional({ checkFalsy: true })
      .trim()
      .isURL()
      .withMessage('Image URL must be a valid URL'),
    body('unit').trim().notEmpty().withMessage('Unit required'),
    body('unit_price').optional().isFloat({ min: 0 }).withMessage('Price must be >= 0'),
    body('category_id').optional().isInt().withMessage('Valid category ID required'),
    body('supplier_id').optional().isInt().withMessage('Valid supplier ID required'),
    body('receiving_warehouse_id')
      .optional()
      .isInt()
      .withMessage('Valid receiving warehouse ID required'),
    body('purchase_unit').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
    body('conversion_factor')
      .optional({ checkFalsy: true })
      .isFloat({ gt: 0 })
      .withMessage('Conversion factor must be greater than 0'),
    // warehouse_stocks is an array of [{warehouse_id, quantity, minimum_stock, maximum_stock, reorder_point, warehouse_location}]
    body('warehouse_stocks').optional().isArray().withMessage('warehouse_stocks must be an array'),
    body('warehouse_stocks.*.warehouse_id')
      .optional()
      .isInt()
      .withMessage('Each warehouse_stock warehouse_id must be valid'),
    body('warehouse_stocks.*.quantity')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Each warehouse_stock quantity must be >= 0'),
    body('warehouse_stocks.*.minimum_stock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Each warehouse_stock minimum_stock must be >= 0'),
    body('warehouse_stocks.*.maximum_stock')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Each warehouse_stock maximum_stock must be >= 0'),
    body('warehouse_stocks.*.reorder_point')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Each warehouse_stock reorder_point must be >= 0'),
    body('warehouse_stocks.*.warehouse_location')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('warehouse_location max 200 chars'),
  ],

  updateMaterial: [
    param('id').isInt().withMessage('Valid material ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 200 }),
    body('sku').optional().trim().isLength({ min: 1, max: 100 }),
    body('barcode').optional().trim().isLength({ max: 100 }),
    body('description').optional().trim(),
    body('image_url')
      .optional({ checkFalsy: true })
      .trim()
      .isURL()
      .withMessage('Image URL must be a valid URL'),
    body('unit').optional().trim().notEmpty(),
    body('unit_price').optional().isFloat({ min: 0 }),
    body('category_id').optional().isInt().withMessage('Valid category ID required'),
    body('supplier_id').optional().isInt().withMessage('Valid supplier ID required'),
    body('receiving_warehouse_id')
      .optional()
      .isInt()
      .withMessage('Valid receiving warehouse ID required'),
    body('purchase_unit').optional({ nullable: true }).trim().isLength({ max: 50 }),
    body('conversion_factor')
      .optional({ nullable: true })
      .isFloat({ gt: 0 })
      .withMessage('Conversion factor must be greater than 0'),
    body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
  ],

  updateMaterialStock: [
    param('id').isInt().withMessage('Valid material ID required'),
    param('stock_id').isInt().withMessage('Valid stock ID required'),
    body('minimum_stock').optional().isFloat({ min: 0 }).withMessage('minimum_stock must be >= 0'),
    body('maximum_stock')
      .optional({ nullable: true })
      .isFloat({ min: 0 })
      .withMessage('maximum_stock must be >= 0'),
    body('reorder_point')
      .optional({ nullable: true })
      .isFloat({ min: 0 })
      .withMessage('reorder_point must be >= 0'),
    body('warehouse_location')
      .optional({ nullable: true })
      .trim()
      .isLength({ max: 200 })
      .withMessage('warehouse_location max 200 chars'),
    body().custom((payload) => {
      const hasAnyField = [
        'minimum_stock',
        'maximum_stock',
        'reorder_point',
        'warehouse_location',
      ].some((field) => payload[field] !== undefined);

      if (!hasAnyField) {
        throw new Error('At least one stock field is required');
      }
      return true;
    }),
  ],

  // Category validators
  createCategory: [
    body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Category name required'),
    body('description').optional().trim(),
    body('parent_id').optional().isInt(),
  ],

  updateCategory: [
    param('id').isInt().withMessage('Valid category ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 100 }),
    body('description').optional().trim(),
    body('parent_id').optional().isInt(),
    body('is_active').optional().isBoolean(),
  ],

  // Supplier validators
  createSupplier: [
    body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Supplier name required'),
    body('code').trim().isLength({ min: 1, max: 50 }).withMessage('Supplier code required'),
    body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
    body('phone').optional().trim(),
    body('rating').optional().isFloat({ min: 0, max: 5 }),
  ],

  updateSupplier: [
    param('id').isInt().withMessage('Valid supplier ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 200 }),
    body('code').optional().trim().isLength({ min: 1, max: 50 }),
    body('email').optional({ checkFalsy: true }).isEmail().normalizeEmail(),
    body('phone').optional().trim(),
    body('rating').optional().isFloat({ min: 0, max: 5 }),
    body('is_active').optional().isBoolean(),
  ],

  // Department validators
  createDepartment: [
    body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Department name required'),
    body('code')
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage('Department code required')
      .custom(async (value, { req }) => {
        const { company_id } = req.body;
        if (!company_id) return true;
        const existing = await prisma.department.findFirst({
          where: { code: value.toUpperCase(), companyId: parseInt(company_id) },
        });
        if (existing) {
          throw new Error(
            `Department code "${value.toUpperCase()}" already exists for this company`,
          );
        }
        return true;
      }),
    body('company_id').isInt().withMessage('Company ID required'),
    body('description').optional().trim(),
  ],

  updateDepartment: [
    param('id').isInt().withMessage('Valid department ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 100 }),
    body('code')
      .optional()
      .trim()
      .isLength({ min: 1, max: 50 })
      .custom(async (value, { req }) => {
        const { id } = req.params;
        const { company_id } = req.body;
        const departmentId = parseInt(id);

        // Get the current department to find its company if not provided
        const current = await prisma.department.findUnique({
          where: { id: departmentId },
          select: { companyId: true },
        });
        if (!current) return true;

        const targetCompanyId = company_id !== undefined ? parseInt(company_id) : current.companyId;

        // Check if another department with same code exists in target company
        const existing = await prisma.department.findFirst({
          where: {
            code: value.toUpperCase(),
            companyId: targetCompanyId,
            NOT: { id: departmentId }, // Exclude current department
          },
        });
        if (existing) {
          throw new Error(
            `Department code "${value.toUpperCase()}" already exists for this company`,
          );
        }
        return true;
      }),
    body('company_id').optional({ nullable: true }).isInt(),
    body('description').optional().trim(),
    body('is_active').optional().isBoolean(),
  ],

  // Company validators
  createCompany: [
    body('name').trim().isLength({ min: 1, max: 150 }).withMessage('Company name required'),
    body('code').trim().isLength({ min: 1, max: 50 }).withMessage('Company code required'),
    body('description').optional().trim(),
  ],

  updateCompany: [
    param('id').isInt().withMessage('Valid company ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 150 }),
    body('code').optional().trim().isLength({ min: 1, max: 50 }),
    body('description').optional().trim(),
    body('is_active').optional().isBoolean(),
  ],

  // Employee validators
  createEmployee: [
    body('employee_code')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Employee code must be 2-50 characters')
      .custom(async (value, { req }) => {
        const { company_id } = req.body;
        if (!company_id) return true;
        const existing = await prisma.employee.findFirst({
          where: { employeeCode: value.toUpperCase(), companyId: parseInt(company_id) },
        });
        if (existing) {
          throw new Error(`Employee code "${value.toUpperCase()}" already exists for this company`);
        }
        return true;
      }),
    body('first_name').trim().isLength({ min: 1, max: 100 }).withMessage('First name required'),
    body('last_name').trim().isLength({ min: 1, max: 100 }).withMessage('Last name required'),
    body('company_id').isInt().withMessage('Valid company ID required'),
    body('department_id').isInt().withMessage('Valid department ID required'),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Valid email required'),
    body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
    body('notes').optional().trim(),
  ],

  updateEmployee: [
    param('id').isInt().withMessage('Valid employee ID required'),
    body('employee_code')
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .custom(async (value, { req }) => {
        const { id } = req.params;
        const { company_id } = req.body;
        const employeeId = parseInt(id);

        // Get the current employee to find its company if not provided
        const current = await prisma.employee.findUnique({
          where: { id: employeeId },
          select: { companyId: true },
        });
        if (!current) return true;

        const targetCompanyId = company_id !== undefined ? parseInt(company_id) : current.companyId;

        // Check if another employee with same code exists in target company
        const existing = await prisma.employee.findFirst({
          where: {
            employeeCode: value.toUpperCase(),
            companyId: targetCompanyId,
            NOT: { id: employeeId }, // Exclude current employee
          },
        });
        if (existing) {
          throw new Error(`Employee code "${value.toUpperCase()}" already exists for this company`);
        }
        return true;
      }),
    body('first_name').optional().trim().isLength({ min: 1, max: 100 }),
    body('last_name').optional().trim().isLength({ min: 1, max: 100 }),
    body('company_id').optional().isInt(),
    body('department_id').optional().isInt(),
    body('email').optional({ checkFalsy: true }).isEmail(),
    body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 50 }),
    body('notes').optional().trim(),
    body('is_active').optional().isBoolean(),
  ],

  // Transaction validators
  createTransaction: [
    body('material_id').isInt().withMessage('Material ID required'),
    body('type')
      .isIn(['issue', 'return', 'purchase', 'transfer'])
      .withMessage('Valid transaction type required'),
    body('quantity').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0'),
    body('company_id').optional({ nullable: true }).isInt(),
    body('department_id').optional({ nullable: true }).isInt(),
    body('employee_id').optional({ nullable: true }).isInt(),
    body('notes').optional().trim(),
  ],

  // Purchase Order validators
  createPurchaseOrder: [
    body('supplier_id').isInt().withMessage('Supplier ID required'),
    body('warehouse_id').isInt().withMessage('Warehouse ID required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item required'),
    body('items.*.material_id').isInt().withMessage('Material ID required for each item'),
    body('items.*.quantity').isFloat({ gt: 0 }).withMessage('Quantity must be > 0'),
    body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
    body('expected_delivery').optional({ checkFalsy: true }).isISO8601(),
  ],

  updatePurchaseOrder: [
    param('id').notEmpty().withMessage('ID required'),
    body('supplier_id').optional().isInt().withMessage('Valid supplier ID required'),
    body('warehouse_id').optional().isInt().withMessage('Valid warehouse ID required'),
    body('items').optional().isArray({ min: 1 }).withMessage('At least one item required'),
    body('items.*.material_id').optional().isInt(),
    body('items.*.quantity').optional().isFloat({ gt: 0 }),
    body('items.*.unit_price').optional().isFloat({ min: 0 }),
    body('expected_delivery').optional({ checkFalsy: true }).isISO8601(),
    body('notes').optional().trim(),
  ],

  // Warehouse validators
  createWarehouse: [
    body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Warehouse name required'),
    body('code').trim().isLength({ min: 1, max: 50 }).withMessage('Warehouse code required'),
    body('warehouse_type')
      .optional()
      .isIn(['building', 'subwarehouse'])
      .withMessage('warehouse_type must be building or subwarehouse'),
    body('parent_warehouse_id').optional({ nullable: true }).isInt(),
    body('capacity').optional().isInt({ min: 0 }),
  ],

  updateWarehouse: [
    param('id').isInt().withMessage('Valid warehouse ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 200 }),
    body('code').optional().trim().isLength({ min: 1, max: 50 }),
    body('warehouse_type').optional().isIn(['building', 'subwarehouse']),
    body('parent_warehouse_id').optional({ nullable: true }).isInt(),
    body('capacity').optional().isInt({ min: 0 }),
    body('is_active').optional().isBoolean(),
  ],

  // User validators
  createUser: [
    body('username')
      .trim()
      .isLength({ min: 3, max: 100 })
      .withMessage('Username must be 3-100 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    passwordPolicyValidator('password'),
    body('first_name').trim().notEmpty().withMessage('First name required'),
    body('last_name').trim().notEmpty().withMessage('Last name required'),
    body('role_id').optional().isInt().withMessage('Valid role ID required'),
    body('employee_code').optional({ checkFalsy: true }).trim().isLength({ min: 2, max: 50 }),
    body('company_id').optional({ nullable: true }).isInt(),
    body('department_id').optional({ nullable: true }).isInt(),
  ],

  updateUser: [
    param('id').notEmpty().withMessage('ID required'),
    body('username').optional().trim().isLength({ min: 3, max: 100 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('first_name').optional().trim().notEmpty(),
    body('last_name').optional().trim().notEmpty(),
    body('password')
      .optional({ checkFalsy: true })
      .custom((value) => {
        const { valid, errors } = validatePasswordAgainstPolicy(value);
        if (!valid) {
          throw new Error(`Password ${errors.join(', ')}`);
        }
        return true;
      }),
    body('role_id').optional().isInt(),
    body('employee_code').optional({ nullable: true }).trim().isLength({ min: 2, max: 50 }),
    body('company_id').optional({ nullable: true }).isInt(),
    body('department_id').optional({ nullable: true }).isInt(),
    body('is_active').optional().isBoolean(),
  ],

  // Floor plan validators
  floorPlanIdParam: [param('id').isInt().withMessage('Valid floor plan ID required')],

  floorSeatIdParam: [param('id').isInt().withMessage('Valid floor seat ID required')],

  createFloorPlan: [
    body('name').trim().isLength({ min: 1, max: 150 }).withMessage('Floor plan name is required'),
    body('company_id').isInt().withMessage('Valid company ID required'),
    body('floor').optional().isInt({ min: 1 }).withMessage('floor must be an integer >= 1'),
    body('width').optional().isInt({ min: 100 }).withMessage('width must be an integer >= 100'),
    body('height').optional().isInt({ min: 100 }).withMessage('height must be an integer >= 100'),
    body('bg_image_url')
      .optional({ nullable: true, checkFalsy: true })
      .trim()
      .custom((value) => {
        if (!isValidFloorPlanBackgroundValue(value)) {
          throw new Error('bg_image_url must be a valid image URL or data URL');
        }
        return true;
      }),
    body('zones').optional().isArray().withMessage('zones must be an array'),
    body('zones.*.label').optional().trim().isLength({ min: 1, max: 150 }),
    body('zones.*.department_id').optional({ nullable: true }).isInt(),
    body('zones.*.x').optional().isInt(),
    body('zones.*.y').optional().isInt(),
    body('zones.*.width').optional().isInt({ min: 1 }),
    body('zones.*.height').optional().isInt({ min: 1 }),
    body('zones.*.color').optional({ nullable: true }).trim().isLength({ max: 50 }),
    body('zones.*.seats').optional().isArray(),
    body('zones.*.seats.*.label').optional().trim().isLength({ min: 1, max: 80 }),
    body('zones.*.seats.*.x').optional().isInt(),
    body('zones.*.seats.*.y').optional().isInt(),
    body('zones.*.seats.*.status').optional().trim().isLength({ min: 1, max: 30 }),
    body('zones.*.seats.*.employee_id').optional({ nullable: true }).isInt(),
  ],

  updateFloorPlan: [
    param('id').isInt().withMessage('Valid floor plan ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 150 }),
    body('company_id').optional().isInt(),
    body('floor').optional().isInt({ min: 1 }),
    body('width').optional().isInt({ min: 100 }),
    body('height').optional().isInt({ min: 100 }),
    body('is_active').optional().isBoolean(),
    body('bg_image_url')
      .optional({ nullable: true, checkFalsy: true })
      .trim()
      .custom((value) => {
        if (!isValidFloorPlanBackgroundValue(value)) {
          throw new Error('bg_image_url must be a valid image URL or data URL');
        }
        return true;
      }),
  ],

  updateFloorPlanLayout: [
    param('id').isInt().withMessage('Valid floor plan ID required'),
    body('zones').isArray().withMessage('zones must be an array'),
    body('zones.*.label').trim().isLength({ min: 1, max: 150 }),
    body('zones.*.department_id').optional({ nullable: true }).isInt(),
    body('zones.*.x').isInt(),
    body('zones.*.y').isInt(),
    body('zones.*.width').isInt({ min: 1 }),
    body('zones.*.height').isInt({ min: 1 }),
    body('zones.*.color').optional({ nullable: true }).trim().isLength({ max: 50 }),
    body('zones.*.seats').optional().isArray(),
    body('zones.*.seats.*.label').trim().isLength({ min: 1, max: 80 }),
    body('zones.*.seats.*.x').isInt(),
    body('zones.*.seats.*.y').isInt(),
    body('zones.*.seats.*.status').optional().trim().isLength({ min: 1, max: 30 }),
    body('zones.*.seats.*.employee_id').optional({ nullable: true }).isInt(),
  ],

  createFloorSeat: [
    body('zone_id').isInt().withMessage('Valid zone_id required'),
    body('label').trim().isLength({ min: 1, max: 80 }).withMessage('Seat label is required'),
    body('x').isInt().withMessage('x is required'),
    body('y').isInt().withMessage('y is required'),
    body('status').optional().trim().isLength({ min: 1, max: 30 }),
    body('employee_id').optional({ nullable: true }).isInt(),
  ],

  updateFloorSeat: [
    param('id').isInt().withMessage('Valid floor seat ID required'),
    body('label').optional().trim().isLength({ min: 1, max: 80 }),
    body('x').optional().isInt(),
    body('y').optional().isInt(),
    body('status').optional().trim().isLength({ min: 1, max: 30 }),
    body('employee_id').optional({ nullable: true }).isInt(),
  ],

  assignFloorSeat: [
    param('id').isInt().withMessage('Valid floor seat ID required'),
    body('employee_id').optional({ nullable: true }).isInt(),
  ],

  passwordPolicy: [
    body('min_length')
      .optional()
      .isInt({ min: 6, max: 128 })
      .withMessage('min_length must be between 6 and 128'),
    body('min_lowercase')
      .optional()
      .isInt({ min: 0, max: 32 })
      .withMessage('min_lowercase must be between 0 and 32'),
    body('min_uppercase')
      .optional()
      .isInt({ min: 0, max: 32 })
      .withMessage('min_uppercase must be between 0 and 32'),
    body('min_numbers')
      .optional()
      .isInt({ min: 0, max: 32 })
      .withMessage('min_numbers must be between 0 and 32'),
    body('min_symbols')
      .optional()
      .isInt({ min: 0, max: 32 })
      .withMessage('min_symbols must be between 0 and 32'),
  ],

  // Pagination
  pagination: [
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
    query('search').optional().trim(),
    query('sort_by').optional().trim(),
    query('sort_order').optional().isIn(['asc', 'desc']),
  ],

  // ID param
  idParam: [param('id').notEmpty().withMessage('ID required')],
};

module.exports = validators;
