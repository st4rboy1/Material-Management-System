const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/users/roles:
 *   get:
 *     tags: [Users]
 *     summary: Get all roles
 *     responses:
 *       200: { description: List of roles }
 */
router.get('/roles', auth, userController.getRoles);

/**
 * @swagger
 * /api/users:
 *   get:
 *     tags: [Users]
 *     summary: Get all users (Admin/Manager)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: role
 *         schema: { type: string }
 *     responses:
 *       200: { description: Paginated user list }
 */
router.get('/', auth, roleCheck('admin', 'manager'), userController.getAll);

/**
 * @swagger
 * /api/users:
 *   post:
 *     tags: [Users]
 *     summary: Create a new user (Admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, email, password, first_name, last_name]
 *             properties:
 *               username: { type: string }
 *               email: { type: string }
 *               password: { type: string }
 *               first_name: { type: string }
 *               last_name: { type: string }
 *               role_id: { type: integer }
 *     responses:
 *       201: { description: User created }
 */
router.post('/', auth, roleCheck('admin'), validators.createUser, validate, userController.create);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Get user by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User details }
 */
router.get(
  '/:id',
  auth,
  roleCheck('admin', 'manager'),
  validators.idParam,
  validate,
  userController.getById,
);

/**
 * @swagger
 * /api/users/{id}:
 *   put:
 *     tags: [Users]
 *     summary: Update user (users can update own profile, admin/manager can update others)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: User updated }
 */
router.put('/:id', auth, validators.updateUser, validate, userController.update);

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     tags: [Users]
 *     summary: Deactivate user (Admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *     responses:
 *       200: { description: User deactivated }
 */
router.patch(
  '/:id',
  auth,
  roleCheck('admin'),
  validators.idParam,
  validate,
  userController.archive,
);

module.exports = router;
