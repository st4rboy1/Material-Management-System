const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/categories:
 *   get:
 *     tags: [Categories]
 *     summary: Get all categories
 *     responses:
 *       200: { description: Category list }
 */
router.get('/', auth, categoryController.getAll);

/**
 * @swagger
 * /api/categories/{id}:
 *   get:
 *     tags: [Categories]
 *     summary: Get category by ID
 */
router.get('/:id', auth, validators.idParam, validate, categoryController.getById);

router.get('/:id/materials', auth, validators.idParam, validate, categoryController.getMaterials);

/**
 * @swagger
 * /api/categories:
 *   post:
 *     tags: [Categories]
 *     summary: Create category (Admin/Manager)
 */
router.post(
  '/',
  auth,
  roleCheck('admin', 'manager'),
  validators.createCategory,
  validate,
  categoryController.create,
);

/**
 * @swagger
 * /api/categories/{id}:
 *   put:
 *     tags: [Categories]
 *     summary: Update category (Admin/Manager)
 */
router.put(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.updateCategory,
  validate,
  categoryController.update,
);

/**
 * @swagger
 * /api/categories/{id}:
 *   patch:
 *     tags: [Categories]
 *     summary: Archive category (Admin only)
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  categoryController.archive,
);

/**
 * @swagger
 * /api/categories/{id}/restore:
 *   put:
 *     tags: [Categories]
 *     summary: Restore archived category (Admin only)
 */
router.put(
  '/:id/restore',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  categoryController.restore,
);

module.exports = router;
