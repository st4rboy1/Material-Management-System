const express = require('express');
const router = express.Router();
const exportController = require('../controllers/export.controller');
const auth = require('../middleware/auth');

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

module.exports = router;
