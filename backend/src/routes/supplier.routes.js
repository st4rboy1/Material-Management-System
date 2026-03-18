const express = require('express');
const router = express.Router();
const supplierController = require('../controllers/supplier.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/suppliers:
 *   get:
 *     tags: [Suppliers]
 *     summary: Get all suppliers (paginated)
 */
router.get('/', auth, supplierController.getAll);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   get:
 *     tags: [Suppliers]
 *     summary: Get supplier by ID
 */
router.get('/:id', auth, validators.idParam, validate, supplierController.getById);

/**
 * @swagger
 * /api/suppliers/{id}/performance:
 *   get:
 *     tags: [Suppliers]
 *     summary: Get supplier order performance analytics
 */
router.get(
  '/:id/performance',
  auth,
  validators.idParam,
  validate,
  supplierController.getPerformance,
);

/**
 * @swagger
 * /api/suppliers:
 *   post:
 *     tags: [Suppliers]
 *     summary: Create supplier (Admin/Manager)
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createSupplier,
  validate,
  supplierController.create,
);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   put:
 *     tags: [Suppliers]
 *     summary: Update supplier (Admin/Manager)
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateSupplier,
  validate,
  supplierController.update,
);

/**
 * @swagger
 * /api/suppliers/{id}:
 *   delete:
 *     tags: [Suppliers]
 *     summary: Delete supplier (Admin only)
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  supplierController.archive,
);

/**
 * @swagger
 * /api/suppliers/{id}/restore:
 *   put:
 *     tags: [Suppliers]
 *     summary: Restore archived supplier (Admin only)
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  supplierController.restore,
);

module.exports = router;
