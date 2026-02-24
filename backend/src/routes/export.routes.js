const express = require('express');
const router = express.Router();
const exportController = require('../controllers/export.controller');
const auth = require('../middleware/auth');

/**
 * @swagger
 * /api/export/materials/csv:
 *   get:
 *     tags: [Export]
 *     summary: Export materials as CSV
 */
router.get('/materials/csv', auth, exportController.materialsCSV);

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
 * /api/export/transactions/csv:
 *   get:
 *     tags: [Export]
 *     summary: Export transactions as CSV
 */
router.get('/transactions/csv', auth, exportController.transactionsCSV);

/**
 * @swagger
 * /api/export/qrcode/{materialId}:
 *   get:
 *     tags: [Export]
 *     summary: Generate QR code for a material
 */
router.get('/qrcode/:materialId', auth, exportController.generateQRCode);

module.exports = router;
