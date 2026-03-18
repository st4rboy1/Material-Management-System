const express = require('express');
const router = express.Router();
const warehouseController = require('../controllers/warehouse.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/warehouses:
 *   get:
 *     tags: [Warehouses]
 *     summary: Get all warehouses
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Filter by name or code (case-insensitive)
 *       - in: query
 *         name: is_active
 *         schema: { type: string, enum: ['true','false'] }
 *         description: Include inactive warehouses when set to false
 */
router.get('/', auth, warehouseController.getAll);

/**
 * @swagger
 * /api/warehouses/{id}:
 *   get:
 *     tags: [Warehouses]
 *     summary: Get warehouse by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 */
router.get('/:id', auth, validators.idParam, validate, warehouseController.getById);

router.get('/:id/materials', auth, validators.idParam, validate, warehouseController.getMaterials);

/**
 * @swagger
 * /api/warehouses:
 *   post:
 *     tags: [Warehouses]
 *     summary: Create a new warehouse (Admin/Manager)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, code]
 *             properties:
 *               name: { type: string }
 *               code: { type: string }
 *               address: { type: string }
 *               city: { type: string }
 *               state: { type: string }
 *               country: { type: string }
 *               capacity: { type: integer }
 *               manager_id: { type: integer }
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createWarehouse,
  validate,
  warehouseController.create,
);

/**
 * @swagger
 * /api/warehouses/{id}:
 *   put:
 *     tags: [Warehouses]
 *     summary: Update warehouse (Admin/Manager)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               code: { type: string }
 *               address: { type: string }
 *               city: { type: string }
 *               state: { type: string }
 *               country: { type: string }
 *               capacity: { type: integer }
 *               manager_id: { type: integer }
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateWarehouse,
  validate,
  warehouseController.update,
);

/**
 * @swagger
 * /api/warehouses/{id}:
 *   delete:
 *     tags: [Warehouses]
 *     summary: Delete warehouse (Admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  warehouseController.archive,
);

/**
 * @swagger
 * /api/warehouses/{id}/restore:
 *   put:
 *     tags: [Warehouses]
 *     summary: Restore archived warehouse (Admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  warehouseController.restore,
);

module.exports = router;
