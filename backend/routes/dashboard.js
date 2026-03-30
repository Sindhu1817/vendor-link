const express = require('express');
const router = express.Router();
const Request = require('../models/Request');
const User = require('../models/User');
const Chat = require('../models/Chat');
const { protect } = require('../middleware/auth');

router.get('/stats', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;

    if (role === 'vendor') {
      const totalRequests = await Request.countDocuments({ vendor: userId });
      const pendingRequests = await Request.countDocuments({ vendor: userId, status: { $in: ['pending', 'broadcasted'] } });
      const acceptedRequests = await Request.countDocuments({ vendor: userId, status: 'accepted' });
      const completedRequests = await Request.countDocuments({ vendor: userId, status: 'completed' });
      const inProgressRequests = await Request.countDocuments({ vendor: userId, status: 'in_progress' });
      const recentRequests = await Request.find({ vendor: userId })
        .populate('supplier', 'name companyName')
        .sort({ createdAt: -1 }).limit(5);
      const activeChats = await Chat.countDocuments({ vendor: userId, isActive: true });

      res.json({
        success: true,
        stats: { totalRequests, pendingRequests, acceptedRequests, completedRequests, inProgressRequests, activeChats },
        recentRequests
      });
    } else {
      const totalAccepted = await Request.countDocuments({ supplier: userId });
      const completedRequests = await Request.countDocuments({ supplier: userId, status: 'completed' });
      const inProgressRequests = await Request.countDocuments({ supplier: userId, status: { $in: ['accepted', 'in_progress'] } });
      const pendingRequests = await Request.countDocuments({ notifiedSuppliers: userId, status: { $in: ['broadcasted', 'pending'] } });
      const recentRequests = await Request.find({ $or: [{ supplier: userId }, { notifiedSuppliers: userId, status: { $in: ['broadcasted', 'pending'] } }] })
        .populate('vendor', 'name companyName')
        .sort({ createdAt: -1 }).limit(5);
      const activeChats = await Chat.countDocuments({ supplier: userId, isActive: true });

      res.json({
        success: true,
        stats: { totalAccepted, completedRequests, inProgressRequests, pendingRequests, activeChats },
        recentRequests
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
