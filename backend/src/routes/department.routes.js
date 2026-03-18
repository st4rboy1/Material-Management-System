const express = require('express');
const router = express.Router();
const deptController = require('../controllers/department.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * tags:
 *   name: Departments
 *   description: Department management for tracking material issuance destinations
 */

/**
 * @swagger
 * /departments:
 *   get:
 *     summary: List all departments
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: include_inactive
 *         schema: { type: boolean }
 *     responses:
 *       200:
 *         description: Paginated list of departments
 */
router.get('/', auth, validators.pagination, validate, deptController.getAll);

/**
 * @swagger
 * /departments/{id}:
 *   get:
 *     summary: Get a department by ID
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Department detail
 *       404:
 *         description: Not found
 */
router.get('/:id', auth, validators.idParam, validate, deptController.getById);

router.get('/:id/details', auth, validators.idParam, validate, deptController.getDetails);

/**
 * @swagger
 * /departments:
 *   post:
 *     summary: Create a department
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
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
 *               description: { type: string }
 *     responses:
 *       201:
 *         description: Created
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createDepartment,
  validate,
  deptController.create,
);

/**
 * @swagger
 * /departments/{id}:
 *   put:
 *     summary: Update a department
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Updated
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateDepartment,
  validate,
  deptController.update,
);

/**
 * @swagger
 * /departments/{id}:
 *   delete:
 *     summary: Deactivate a department
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Deactivated
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  deptController.archive,
);

/**
 * @swagger
 * /departments/{id}/restore:
 *   put:
 *     summary: Restore a department
 *     tags: [Departments]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Restored
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  deptController.restore,
);

module.exports = router;
