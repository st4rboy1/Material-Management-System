const express = require('express');
const router = express.Router();
const poController = require('../controllers/purchaseOrder.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/purchase-orders:
 *   get:
 *     tags: [Purchase Orders]
 *     summary: Get all purchase orders (paginated)
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [pending, approved, rejected, received, cancelled] }
 *       - in: query
 *         name: supplier_id
 *         schema: { type: integer }
 */
router.get('/', auth, poController.getAll);

/**
 * @swagger
 * /api/purchase-orders/{id}:
 *   get:
 *     tags: [Purchase Orders]
 *     summary: Get purchase order by ID with items
 */
router.get('/:id', auth, validators.idParam, validate, poController.getById);

/**
 * @swagger
 * /api/purchase-orders:
 *   post:
 *     tags: [Purchase Orders]
 *     summary: Create purchase order (Admin/Manager)
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createPurchaseOrder,
  validate,
  poController.create,
);

/**
 * @swagger
 * /api/purchase-orders/{id}:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Update pending purchase order (Admin/Manager)
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updatePurchaseOrder,
  validate,
  poController.update,
);

/**
 * @swagger
 * /api/purchase-orders/{id}/approve:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Approve purchase order and update stock (Admin/Manager)
 */
router.put(
  '/:id/approve',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  poController.approve,
);

/**
 * @swagger
 * /api/purchase-orders/{id}/reject:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Reject purchase order (Admin/Manager)
 */
router.put(
  '/:id/reject',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  poController.reject,
);

/**
 * @swagger
 * /api/purchase-orders/{id}/receive:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Mark approved purchase order as received (Admin/Manager)
 */
router.put(
  '/:id/receive',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  poController.receive,
);

/**
 * @swagger
 * /api/purchase-orders/{id}/cancel:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Cancel pending purchase order (Admin/Manager)
 */
router.put(
  '/:id/cancel',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  poController.cancel,
);

/**
 * @swagger
 * /api/purchase-orders/{id}:
 *   delete:
 *     tags: [Purchase Orders]
 *     summary: Delete pending purchase order (Admin only, soft delete)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Purchase order deleted }
 */
router.patch('/:id', auth, roleCheck('admin'), validators.idParam, validate, poController.archive);

/**
 * @swagger
 * /api/purchase-orders/{id}/restore:
 *   put:
 *     tags: [Purchase Orders]
 *     summary: Restore archived purchase order (Admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Purchase order restored }
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  poController.restore,
);

module.exports = router;
