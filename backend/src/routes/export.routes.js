const express = require('express');
const router = express.Router();
const exportController = require('../controllers/export.controller');
const auth = require('../middleware/auth');
const { authWithQueryToken } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/export/materials/excel:
 *   get:
 *     tags: [Export]
 *     summary: Export materials as Excel
 */
router.get('/materials/excel', auth, exportController.materialsExcel);

/**
 * @swagger
 * /api/export/qrcode/{materialId}:
 *   get:
 *     tags: [Export]
 *     summary: Generate QR code for a material
 */
router.get('/qrcode/:materialId', auth, exportController.generateQRCode);

/**
 * @swagger
 * /api/export/purchase-orders/{id}/pdf:
 *   get:
 *     tags: [Export]
 *     summary: Export a purchase order as PDF (Admin/Manager)
 */
router.get(
  '/purchase-orders/:id/pdf',
  authWithQueryToken,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  exportController.purchaseOrderPdf,
);

/**
 * @swagger
 * /api/export/purchase-orders/{id}/preview:
 *   get:
 *     tags: [Export]
 *     summary: View a purchase order preview as HTML (Admin/Manager)
 */
router.get(
  '/purchase-orders/:id/preview',
  authWithQueryToken,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  exportController.purchaseOrderPreview,
);

module.exports = router;
