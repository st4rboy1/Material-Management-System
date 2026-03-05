const { body, param, query } = require('express-validator');

const validators = {
  // Auth validators
  register: [
    body('username').trim().isLength({ min: 3, max: 100 }).withMessage('Username must be 3-100 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
      .withMessage('Password must be 8+ chars with upper, lower, number, and symbol'),
    body('first_name').trim().notEmpty().withMessage('First name required'),
    body('last_name').trim().notEmpty().withMessage('Last name required'),
  ],

  login: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').notEmpty().withMessage('Password required'),
  ],

  changePassword: [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
      .withMessage('New password must be 8+ chars with upper, lower, number, and symbol'),
  ],

  // Material validators
  createMaterial: [
    body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Material name required (max 200 chars)'),
    body('sku').trim().isLength({ min: 1, max: 100 }).withMessage('SKU required'),
    body('unit').trim().notEmpty().withMessage('Unit required'),
    body('quantity').optional().isFloat({ min: 0 }).withMessage('Quantity must be >= 0'),
    body('unit_price').optional().isFloat({ min: 0 }).withMessage('Price must be >= 0'),
    body('minimum_stock').optional().isFloat({ min: 0 }).withMessage('Minimum stock must be >= 0'),
    body('category_id').optional().isInt().withMessage('Valid category ID required'),
    body('supplier_id').optional().isInt().withMessage('Valid supplier ID required'),
    body('warehouse_id').optional().isInt().withMessage('Valid warehouse ID required'),
  ],

  updateMaterial: [
    param('id').isInt().withMessage('Valid material ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 200 }),
    body('unit').optional().trim().notEmpty(),
    body('quantity').optional().isFloat({ min: 0 }),
    body('unit_price').optional().isFloat({ min: 0 }),
    body('minimum_stock').optional().isFloat({ min: 0 }),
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

  // Transaction validators
  createTransaction: [
    body('material_id').isInt().withMessage('Material ID required'),
    body('type').isIn(['issue', 'return', 'purchase', 'adjustment', 'transfer']).withMessage('Valid transaction type required'),
    body('quantity').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0'),
    body('notes').optional().trim(),
    body('department_id').custom((value, { req }) => {
      if (req.body.type === 'issue' && !value) {
        throw new Error('Department ID is required for issue transactions');
      }
      if (value && !Number.isInteger(parseInt(value))) {
        throw new Error('Department ID must be a valid integer');
      }
      return true;
    }),
    body('from_warehouse_id').custom((value, { req }) => {
      if (req.body.type === 'transfer' && !value) {
        throw new Error('From warehouse ID is required for transfer transactions');
      }
      if (value && !Number.isInteger(parseInt(value))) {
        throw new Error('From warehouse ID must be a valid integer');
      }
      return true;
    }),
    body('to_warehouse_id').custom((value, { req }) => {
      if (req.body.type === 'transfer' && !value) {
        throw new Error('To warehouse ID is required for transfer transactions');
      }
      if (value && !Number.isInteger(parseInt(value))) {
        throw new Error('To warehouse ID must be a valid integer');
      }
      return true;
    }),
  ],

  // Purchase Order validators
  createPurchaseOrder: [
    body('supplier_id').isInt().withMessage('Supplier ID required'),
    body('warehouse_id').isInt().withMessage('Warehouse ID required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item required'),
    body('items.*.material_id').isInt().withMessage('Material ID required for each item'),
    body('items.*.quantity').isFloat({ gt: 0 }).withMessage('Quantity must be > 0'),
    body('items.*.unit_price').isFloat({ min: 0 }).withMessage('Price must be >= 0'),
    body('expected_delivery').optional().isISO8601(),
  ],

  updatePurchaseOrder: [
    param('id').notEmpty().withMessage('ID required'),
    body('supplier_id').optional().isInt().withMessage('Valid supplier ID required'),
    body('warehouse_id').optional().isInt().withMessage('Valid warehouse ID required'),
    body('items').optional().isArray({ min: 1 }).withMessage('At least one item required'),
    body('items.*.material_id').optional().isInt(),
    body('items.*.quantity').optional().isFloat({ gt: 0 }),
    body('items.*.unit_price').optional().isFloat({ min: 0 }),
    body('expected_delivery').optional().isISO8601(),
    body('notes').optional().trim(),
  ],

  // Warehouse validators
  createWarehouse: [
    body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Warehouse name required'),
    body('code').trim().isLength({ min: 1, max: 50 }).withMessage('Warehouse code required'),
    body('capacity').optional().isInt({ min: 0 }),
    body('manager_id').optional().isUUID().withMessage('Valid manager ID required'),
  ],

  updateWarehouse: [
    param('id').isInt().withMessage('Valid warehouse ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 200 }),
    body('code').optional().trim().isLength({ min: 1, max: 50 }),
    body('capacity').optional().isInt({ min: 0 }),
    body('manager_id').optional().isUUID(),
    body('is_active').optional().isBoolean(),
  ],

  // User validators
  createUser: [
    body('username').trim().isLength({ min: 3, max: 100 }).withMessage('Username must be 3-100 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })
      .withMessage('Password must be 8+ chars with upper, lower, number, and symbol'),
    body('first_name').trim().notEmpty().withMessage('First name required'),
    body('last_name').trim().notEmpty().withMessage('Last name required'),
    body('role_id').optional().isInt().withMessage('Valid role ID required'),
  ],

  updateUser: [
    param('id').notEmpty().withMessage('ID required'),
    body('username').optional().trim().isLength({ min: 3, max: 100 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('first_name').optional().trim().notEmpty(),
    body('last_name').optional().trim().notEmpty(),
    body('role_id').optional().isInt(),
    body('is_active').optional().isBoolean(),
  ],

  // Department validators
  createDepartment: [
    body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Department name required (max 100 chars)'),
    body('code').trim().isLength({ min: 1, max: 50 }).withMessage('Department code required (max 50 chars)'),
    body('description').optional().trim(),
  ],

  updateDepartment: [
    param('id').isInt().withMessage('Valid department ID required'),
    body('name').optional().trim().isLength({ min: 1, max: 100 }),
    body('code').optional().trim().isLength({ min: 1, max: 50 }),
    body('description').optional().trim(),
    body('is_active').optional().isBoolean(),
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
  idParam: [
    param('id').notEmpty().withMessage('ID required'),
  ],
};

module.exports = validators;
