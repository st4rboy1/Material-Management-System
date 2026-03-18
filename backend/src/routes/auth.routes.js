const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Register a new user
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, email, password, first_name, last_name]
 *             properties:
 *               username: { type: string }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               first_name: { type: string }
 *               last_name: { type: string }
 *     responses:
 *       201: { description: Registration successful }
 *       409: { description: User already exists }
 */
router.post(
  '/register',
  auth,
  roleCheck('admin'),
  validators.register,
  validate,
  authController.register,
);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Login user
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200: { description: Login successful }
 *       401: { description: Invalid credentials }
 */
router.post('/login', validators.login, validate, authController.login);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Get current user profile
 *     responses:
 *       200: { description: User profile }
 */
router.get('/me', auth, authController.getMe);

/**
 * @swagger
 * /api/auth/change-password:
 *   put:
 *     tags: [Authentication]
 *     summary: Change password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [current_password, new_password]
 *             properties:
 *               current_password: { type: string }
 *               new_password: { type: string }
 *     responses:
 *       200: { description: Password changed }
 */
router.put(
  '/change-password',
  auth,
  validators.changePassword,
  validate,
  authController.changePassword,
);

router.get('/password-policy', auth, authController.getPasswordPolicy);
router.put(
  '/password-policy',
  auth,
  roleCheck('admin'),
  validators.passwordPolicy,
  validate,
  authController.updatePasswordPolicy,
);

/**
 * @swagger
 * /api/auth/verify-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Verify current user password before sensitive actions
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               password: { type: string }
 *     responses:
 *       200: { description: Password is valid }
 *       401: { description: Incorrect password }
 */
router.post('/verify-password', auth, authController.verifyPassword);

module.exports = router;
