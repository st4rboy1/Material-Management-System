const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transaction.controller');
const auth = require('../middleware/auth');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/transactions:
 *   get:
 *     tags: [Transactions]
 *     summary: Get all transactions (paginated)
 *     parameters:
 *       - in: query
 *         name: type
 *         schema: { type: string, enum: [issue, return, purchase, adjustment, transfer] }
 *       - in: query
 *         name: material_id
 *         schema: { type: integer }
 *       - in: query
 *         name: date_from
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: date_to
 *         schema: { type: string, format: date }
 */
router.get('/', auth, transactionController.getAll);

/**
 * @swagger
 * /api/transactions/{id}:
 *   get:
 *     tags: [Transactions]
 *     summary: Get transaction by ID
 */
router.get('/:id', auth, validators.idParam, validate, transactionController.getById);

/**
 * @swagger
 * /api/transactions:
 *   post:
 *     tags: [Transactions]
 *     summary: Create transaction (issue, return, purchase, adjustment, transfer)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [material_id, type, quantity]
 *             properties:
 *               material_id: { type: integer }
 *               type: { type: string, enum: [issue, return, purchase, adjustment, transfer] }
 *               quantity: { type: number }
 *               notes: { type: string }
 */
router.post('/', auth, validators.createTransaction, validate, transactionController.create);

module.exports = router;
