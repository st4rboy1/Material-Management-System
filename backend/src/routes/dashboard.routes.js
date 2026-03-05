const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');
const auth = require('../middleware/auth');

/**
 * @swagger
 * /api/dashboard/stats:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get dashboard statistics
 */
router.get('/stats', auth, dashboardController.getStats);

/**
 * @swagger
 * /api/dashboard/monthly-usage:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get monthly usage data (12 months)
 */
router.get('/monthly-usage', auth, dashboardController.getMonthlyUsage);

/**
 * @swagger
 * /api/dashboard/stock-by-category:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get stock distribution by category
 */
router.get('/stock-by-category', auth, dashboardController.getStockByCategory);

/**
 * @swagger
 * /api/dashboard/recent-transactions:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get recent 10 transactions
 */
router.get('/recent-transactions', auth, dashboardController.getRecentTransactions);

/**
 * @swagger
 * /api/dashboard/low-stock-alerts:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get low stock alerts
 */
router.get('/low-stock-alerts', auth, dashboardController.getLowStockAlerts);

/**
 * @swagger
 * /api/dashboard/status-summary:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get status counts for POs, Materials, and Transactions
 */
router.get('/status-summary', auth, dashboardController.getStatusSummary);

/**
 * @swagger
 * /api/dashboard/stock-trends:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get 30-day stock in/out trends
 */
router.get('/stock-trends', auth, dashboardController.getStockTrends);

/**
 * @swagger
 * /api/dashboard/reorder-alerts:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get materials at reorder point (not yet at low stock)
 */
router.get('/reorder-alerts', auth, dashboardController.getReorderAlerts);

/**
 * @swagger
 * /api/dashboard/overstock-alerts:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get overstocked materials (above maximum stock)
 */
router.get('/overstock-alerts', auth, dashboardController.getOverstockAlerts);

module.exports = router;
