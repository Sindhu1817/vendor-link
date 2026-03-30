const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = (io) => {
  // Auth middleware for socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.query.token;
      if (!token) return next(new Error('Authentication error'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'vendorlink_secret_2024');
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    console.log(`✅ Connected: ${user.name} (${user.role}) - ${socket.id}`);

    // Update user online status
    await User.findByIdAndUpdate(user._id, { isOnline: true, socketId: socket.id });

    // Join personal room
    socket.join(`user_${user._id}`);

    // Emit online status to relevant users
    socket.broadcast.emit('user_online', { userId: user._id, role: user.role });

    // Join chat room
    socket.on('join_chat', (requestId) => {
      socket.join(`chat_${requestId}`);
      console.log(`${user.name} joined chat: chat_${requestId}`);
    });

    // Leave chat room
    socket.on('leave_chat', (requestId) => {
      socket.leave(`chat_${requestId}`);
    });

    // Typing indicator
    socket.on('typing', ({ requestId, isTyping }) => {
      socket.to(`chat_${requestId}`).emit('user_typing', {
        userId: user._id,
        name: user.name,
        isTyping
      });
    });

    // Handle location update
    socket.on('update_location', async ({ latitude, longitude }) => {
      await User.findByIdAndUpdate(user._id, {
        location: { type: 'Point', coordinates: [parseFloat(longitude), parseFloat(latitude)] }
      });
    });

    // Disconnect
    socket.on('disconnect', async () => {
      console.log(`❌ Disconnected: ${user.name}`);
      await User.findByIdAndUpdate(user._id, { isOnline: false, socketId: '' });
      socket.broadcast.emit('user_offline', { userId: user._id });
    });
  });

  // Make io accessible via app
  return io;
};
