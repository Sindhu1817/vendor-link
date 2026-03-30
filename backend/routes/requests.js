const express = require('express');
const router = express.Router();
const Request = require('../models/Request');
const User = require('../models/User');
const Chat = require('../models/Chat');
const { protect, vendorOnly, supplierOnly } = require('../middleware/auth');

// @POST /api/requests - Create emergency request (vendor)
router.post('/', protect, vendorOnly, async (req, res) => {
  try {
    const { title, description, category, urgency, quantity, budget, latitude, longitude, requestType, estimatedDelivery, notes } = req.body;

    const vendor = await User.findById(req.user._id);
    const coords = latitude && longitude
      ? [parseFloat(longitude), parseFloat(latitude)]
      : vendor.location.coordinates;

    // 2-minute expiry for acceptance
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

    const request = await Request.create({
      vendor: req.user._id,
      title,
      description,
      category: category || 'other',
      urgency: urgency || 'medium',
      quantity: quantity || '',
      budget: budget || '',
      requestType: requestType || 'text',
      estimatedDelivery: estimatedDelivery || '',
      notes: notes || '',
      location: { type: 'Point', coordinates: coords },
      status: 'pending',
      expiresAt
    });

    // Find nearby suppliers (within 50km)
    const nearbySuppliers = await User.find({
      role: 'supplier',
      isActive: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: coords },
          $maxDistance: 50000
        }
      }
    }).limit(20);

    // Notify suppliers via socket
    const io = req.app.get('io');
    if (io) {
      nearbySuppliers.forEach(supplier => {
        if (supplier.socketId) {
          io.to(supplier.socketId).emit('new_request', {
            request: { ...request.toObject(), vendor: { name: vendor.name, companyName: vendor.companyName, phone: vendor.phone } },
            expiresAt
          });
        }
      });
    }

    await Request.findByIdAndUpdate(request._id, {
      status: 'broadcasted',
      notifiedSuppliers: nearbySuppliers.map(s => s._id)
    });

    res.status(201).json({
      success: true,
      message: 'Request broadcasted to nearby suppliers',
      request,
      nearbyCount: nearbySuppliers.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @GET /api/requests - Get requests (role-based)
router.get('/', protect, async (req, res) => {
  try {
    let requests;
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;
    const filter = {};
    if (status) filter.status = status;

    if (req.user.role === 'vendor') {
      filter.vendor = req.user._id;
      requests = await Request.find(filter)
        .populate('supplier', 'name companyName phone email rating')
        .sort({ createdAt: -1 })
        .skip(skip).limit(parseInt(limit));
    } else {
      // Supplier sees nearby/assigned requests
      filter.$or = [
        { supplier: req.user._id },
        { notifiedSuppliers: req.user._id, status: { $in: ['broadcasted', 'pending'] } }
      ];
      requests = await Request.find(filter)
        .populate('vendor', 'name companyName phone email address')
        .sort({ createdAt: -1 })
        .skip(skip).limit(parseInt(limit));
    }

    const total = await Request.countDocuments(filter);
    res.json({ success: true, requests, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @GET /api/requests/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const request = await Request.findById(req.params.id)
      .populate('vendor', 'name companyName phone email address location')
      .populate('supplier', 'name companyName phone email rating');
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    res.json({ success: true, request });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @PUT /api/requests/:id/accept - Supplier accepts
router.put('/:id/accept', protect, supplierOnly, async (req, res) => {
  try {
    const request = await Request.findById(req.params.id).populate('vendor', 'name socketId');
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!['pending', 'broadcasted'].includes(request.status)) {
      return res.status(400).json({ success: false, message: 'Request no longer available' });
    }
    if (request.expiresAt && new Date() > request.expiresAt) {
      await Request.findByIdAndUpdate(req.params.id, { status: 'expired' });
      return res.status(400).json({ success: false, message: 'Request has expired (2-minute window passed)' });
    }

    const updated = await Request.findByIdAndUpdate(req.params.id, {
      supplier: req.user._id,
      status: 'accepted',
      acceptedAt: new Date()
    }, { new: true }).populate('vendor', 'name companyName phone socketId').populate('supplier', 'name companyName phone');

    // Create chat room
    const chat = await Chat.create({
      request: request._id,
      vendor: request.vendor._id,
      supplier: req.user._id,
      messages: []
    });

    // Notify vendor
    const io = req.app.get('io');
    if (io && request.vendor.socketId) {
      io.to(request.vendor.socketId).emit('request_accepted', {
        request: updated,
        supplier: req.user,
        chatId: chat._id
      });
    }

    res.json({ success: true, message: 'Request accepted', request: updated, chatId: chat._id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @PUT /api/requests/:id/reject - Supplier rejects
router.put('/:id/reject', protect, supplierOnly, async (req, res) => {
  try {
    const request = await Request.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

    await Request.findByIdAndUpdate(req.params.id, {
      $push: { rejectedBy: req.user._id }
    });

    res.json({ success: true, message: 'Request rejected' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @PUT /api/requests/:id/status - Update status
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const request = await Request.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

    const updateData = { status };
    if (status === 'completed') updateData.completedAt = new Date();

    const updated = await Request.findByIdAndUpdate(req.params.id, updateData, { new: true })
      .populate('vendor', 'name companyName socketId')
      .populate('supplier', 'name companyName socketId');

    const io = req.app.get('io');
    if (io) {
      const targetSocketId = req.user.role === 'vendor'
        ? updated.supplier?.socketId
        : updated.vendor?.socketId;
      if (targetSocketId) {
        io.to(targetSocketId).emit('request_status_update', { requestId: req.params.id, status });
      }
    }

    res.json({ success: true, message: 'Status updated', request: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @GET /api/requests/history/all - Order history
router.get('/history/all', protect, async (req, res) => {
  try {
    const filter = req.user.role === 'vendor'
      ? { vendor: req.user._id, status: { $in: ['completed', 'cancelled'] } }
      : { supplier: req.user._id, status: { $in: ['completed', 'cancelled'] } };

    const history = await Request.find(filter)
      .populate('vendor', 'name companyName')
      .populate('supplier', 'name companyName')
      .sort({ updatedAt: -1 });

    res.json({ success: true, history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
