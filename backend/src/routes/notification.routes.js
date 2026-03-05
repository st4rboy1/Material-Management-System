const router = require('express').Router();
const auth = require('../middleware/auth');
const ctrl = require('../controllers/notification.controller');

router.get('/', auth, ctrl.getAll);
router.get('/unread-count', auth, ctrl.getUnreadCount);
router.patch('/mark-all-read', auth, ctrl.markAllRead); // must be before /:id
router.patch('/:id/read', auth, ctrl.markRead);
router.delete('/:id', auth, ctrl.deleteOne);

module.exports = router;
