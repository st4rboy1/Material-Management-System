const express = require('express');
const router = express.Router();
const warehouseController = require('../controllers/warehouse.controller');
const auth = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const validators = require('../middleware/validators');
const validate = require('../middleware/validate');

/**
 * @swagger
 * /api/warehouses:
 *   get:
 *     tags: [Warehouses]
 *     summary: Get all warehouses
 */
router.get('/', auth, warehouseController.getAll);
router.get('/:id', auth, warehouseController.getById);
router.post('/', auth, roleCheck('admin', 'manager'), validators.createWarehouse, validate, warehouseController.create);
router.put('/:id', auth, roleCheck('admin', 'manager'), warehouseController.update);
router.delete('/:id', auth, roleCheck('admin'), warehouseController.delete);

module.exports = router;
