// socket.js - Socket.IO client manager
const socketManager = {
  socket: null,
  listeners: {},

  connect(token) {
    if (this.socket && this.socket.connected) return;
    this.socket = io('/', { auth: { token }, reconnection: true, reconnectionAttempts: 5 });

    this.socket.on('connect', () => {
      console.log('🔌 Socket connected:', this.socket.id);
    });

    this.socket.on('disconnect', () => {
      console.log('🔌 Socket disconnected');
    });

    this.socket.on('connect_error', (err) => {
      console.error('Socket error:', err.message);
    });

    // New emergency request (supplier)
    this.socket.on('new_request', (data) => {
      this.emit('new_request', data);
      // Show emergency notification
      if (window.requestsModule) {
        window.requestsModule.showEmergencyNotification(data);
      }
    });

    // Request accepted (vendor)
    this.socket.on('request_accepted', (data) => {
      this.emit('request_accepted', data);
      toast.success(`🎉 Your request was accepted by ${data.supplier?.name || 'a supplier'}!`);
      if (window.app) window.app.refreshPage();
    });

    // Request status update
    this.socket.on('request_status_update', (data) => {
      this.emit('request_status_update', data);
      toast.info(`Request status updated to: ${data.status}`);
    });

    // New chat message
    this.socket.on('new_message', (data) => {
      this.emit('new_message', data);
    });

    // User typing
    this.socket.on('user_typing', (data) => {
      this.emit('user_typing', data);
    });

    // Online/offline
    this.socket.on('user_online', (data) => this.emit('user_online', data));
    this.socket.on('user_offline', (data) => this.emit('user_offline', data));
  },

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  },

  joinChat(requestId) {
    if (this.socket) this.socket.emit('join_chat', requestId);
  },

  leaveChat(requestId) {
    if (this.socket) this.socket.emit('leave_chat', requestId);
  },

  sendTyping(requestId, isTyping) {
    if (this.socket) this.socket.emit('typing', { requestId, isTyping });
  },

  updateLocation(lat, lng) {
    if (this.socket) this.socket.emit('update_location', { latitude: lat, longitude: lng });
  },

  on(event, cb) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(cb);
  },

  off(event, cb) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(fn => fn !== cb);
    }
  },

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(fn => fn(data));
    }
  }
};
