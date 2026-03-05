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
 * /api/transactions/materials-held-by-department/{departmentId}:
 *   get:
 *     tags: [Transactions]
 *     summary: Get materials currently held by department (issued - returned quantities)
 *     parameters:
 *       - in: path
 *         name: departmentId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Array of materials held by department
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: integer }
 *                   name: { type: string }
 *                   sku: { type: string }
 *                   unit: { type: string }
 *                   quantity_held: { type: number }
 */
router.get('/materials-held-by-department/:departmentId', auth, transactionController.getMaterialsHeldByDepartment);

/**
 * @swagger
 * /api/transactions/materials-issued-to-department/{departmentId}:
 *   get:
 *     tags: [Transactions]
 *     summary: Get materials issued to specific department with available quantities for return
 *     parameters:
 *       - in: path
 *         name: departmentId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Array of materials issued to department
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: integer }
 *                   name: { type: string }
 *                   sku: { type: string }
 *                   unit: { type: string }
 *                   issued_quantity: { type: number }
 *                   returned_quantity: { type: number }
 *                   available_to_return: { type: number }
 */
router.get('/materials-issued-to-department/:departmentId', auth, transactionController.getMaterialsIssuedToDepartment);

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

/**
 * @swagger
 * /api/transactions/{id}:
 *   put:
 *     tags: [Transactions]
 *     summary: Update transaction notes/type (audit-safe)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               notes: { type: string }
 *               type: { type: string, enum: [issue, return, purchase, adjustment, transfer] }
 *     responses:
 *       200: { description: Transaction updated }
 */
router.put('/:id', auth, validators.idParam, validate, transactionController.update);

/**
 * @swagger
 * /api/transactions/{id}:
 *   delete:
 *     tags: [Transactions]
 *     summary: Delete transaction (Admin only, soft delete)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: Transaction deleted }
 */
router.delete('/:id', auth, validators.idParam, validate, transactionController.delete);

module.exports = router;
