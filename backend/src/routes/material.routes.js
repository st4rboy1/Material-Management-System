const express = require('express');
const router = express.Router();
const materialController = require('../controllers/material.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/materials:
 *   get:
 *     tags: [Materials]
 *     summary: Get all materials (returns one row per Stock record - material + warehouse combination)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: category_id
 *         schema: { type: integer }
 *       - in: query
 *         name: supplier_id
 *         schema: { type: integer }
 *       - in: query
 *         name: low_stock
 *         schema: { type: boolean }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [name, sku, createdAt, updatedAt] }
 *       - in: query
 *         name: sort_order
 *         schema: { type: string, enum: [asc, desc] }
 *     responses:
 *       200: { description: Paginated material + stock list }
 */
router.get('/', auth, materialController.getAll);

/**
 * @swagger
 * /api/materials/low-stock:
 *   get:
 *     tags: [Materials]
 *     summary: Get low stock materials
 *     responses:
 *       200: { description: Low stock materials }
 */
router.get('/low-stock', auth, materialController.getLowStock);

/**
 * @swagger
 * /api/materials/barcode/{barcode}:
 *   get:
 *     tags: [Materials]
 *     summary: Get material by barcode
 *     parameters:
 *       - in: path
 *         name: barcode
 *         required: true
 *     responses:
 *       200: { description: Material details }
 */
router.get('/barcode/:barcode', auth, materialController.getByBarcode);

/**
 * @swagger
 * /api/materials/{id}:
 *   get:
 *     tags: [Materials]
 *     summary: Get material by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Material details }
 */
router.get('/:id', auth, validators.idParam, validate, materialController.getById);

/**
 * @swagger
 * /api/materials:
 *   post:
 *     tags: [Materials]
 *     summary: Create material with optional warehouse stocks (Admin/Manager)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, sku, unit, receiving_warehouse_id]
 *             properties:
 *               name: { type: string }
 *               sku: { type: string }
 *               unit: { type: string }
 *               unit_price: { type: number }
 *               category_id: { type: integer }
 *               supplier_id: { type: integer }
 *               receiving_warehouse_id: { type: integer, description: "Required. Default warehouse for receiving materials." }
 *               warehouse_stocks:
 *                 type: array
 *                 description: Optional array of warehouse stock records. Auto-created in receiving_warehouse with 0 qty.
 *                 items:
 *                   type: object
 *                   properties:
 *                     warehouse_id: { type: integer }
 *                     quantity: { type: number }
 *                     minimum_stock: { type: number }
 *                     maximum_stock: { type: number }
 *                     reorder_point: { type: number }
 *                     warehouse_location: { type: string }
 *     responses:
 *       201: { description: Material created with stocks }
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createMaterial,
  validate,
  materialController.create,
);

/**
 * @swagger
 * /api/materials/{id}:
 *   put:
 *     tags: [Materials]
 *     summary: Update material fields (Admin/Manager). For Stock updates, use separate stock endpoint.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               description: { type: string }
 *               sku: { type: string }
 *               barcode: { type: string }
 *               unit: { type: string }
 *               unit_price: { type: number }
 *               category_id: { type: integer }
 *               supplier_id: { type: integer }
 *               receiving_warehouse_id: { type: integer, description: "Default warehouse for receiving materials." }
 *               purchase_unit: { type: string }
 *               conversion_factor: { type: number }
 *               image_url: { type: string }
 *               is_active: { type: boolean }
 *     responses:
 *       200: { description: Material updated }
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateMaterial,
  validate,
  materialController.update,
);

/**
 * @swagger
 * /api/materials/{id}/stock/{stock_id}:
 *   patch:
 *     tags: [Materials]
 *     summary: Update warehouse stock settings (minimum/maximum/reorder/location) for a material (Admin/Manager)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *       - in: path
 *         name: stock_id
 *         required: true
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               minimum_stock: { type: number }
 *               maximum_stock: { type: number, nullable: true }
 *               reorder_point: { type: number, nullable: true }
 *               warehouse_location: { type: string, nullable: true }
 *     responses:
 *       200: { description: Stock settings updated }
 */
router.patch(
  '/:id/stock/:stock_id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateMaterialStock,
  validate,
  materialController.updateStock,
);

/**
 * @swagger
 * /api/materials/{id}:
 *   patch:
 *     tags: [Materials]
 *     summary: Archive material (Admin/Manager only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Material archived }
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  materialController.archive,
);

/**
 * @swagger
 * /api/materials/{id}/restore:
 *   put:
 *     tags: [Materials]
 *     summary: Restore archived material (Admin/Manager only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Material restored }
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  materialController.restore,
);

module.exports = router;
