const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const { protect } = require('../middleware/auth');

// @GET /api/chat/:requestId
router.get('/:requestId', protect, async (req, res) => {
  try {
    const chat = await Chat.findOne({ request: req.params.requestId })
      .populate('vendor', 'name companyName avatar')
      .populate('supplier', 'name companyName avatar')
      .populate('messages.sender', 'name role');
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });
    res.json({ success: true, chat });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @POST /api/chat/:requestId/message
router.post('/:requestId/message', protect, async (req, res) => {
  try {
    const { content, type } = req.body;
    const chat = await Chat.findOne({ request: req.params.requestId });
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });

    const message = { sender: req.user._id, content, type: type || 'text', read: false, createdAt: new Date() };
    chat.messages.push(message);
    await chat.save();

    const populatedChat = await Chat.findById(chat._id).populate('messages.sender', 'name role');
    const newMsg = populatedChat.messages[populatedChat.messages.length - 1];

    const io = req.app.get('io');
    if (io) {
      io.to(`chat_${req.params.requestId}`).emit('new_message', { message: newMsg, requestId: req.params.requestId });
    }

    res.json({ success: true, message: newMsg });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @GET /api/chat - All chats for user
router.get('/', protect, async (req, res) => {
  try {
    const filter = req.user.role === 'vendor'
      ? { vendor: req.user._id }
      : { supplier: req.user._id };

    const chats = await Chat.find(filter)
      .populate('vendor', 'name companyName')
      .populate('supplier', 'name companyName')
      .populate('request', 'title status createdAt')
      .sort({ updatedAt: -1 });

    res.json({ success: true, chats });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
