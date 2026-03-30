// chat.js - Chat module
const chatModule = {
  currentChatId: null,
  currentRequestId: null,
  typingTimer: null,

  mediaRecorder: null,
  audioChunks: [],
  audioBlob: null,
  audioUrl: null,
  isRecording: false,
  recordingStream: null,

  async render() {
    let chats = [];
    try {
      const data = await api.get('/chat');
      chats = data.chats || [];
    } catch (err) {
      toast.error('Failed to load chats');
    }

    return `
    <div class="page-enter">
      <div class="page-header">
        <div class="page-header-left">
          <h1>Messages</h1>
          <p>Real-time chat with your supply partners</p>
        </div>
      </div>
      <div class="chat-layout">
        <div class="chat-list-panel">
          <div class="chat-list-header">💬 Conversations (${chats.length})</div>
          <div class="chat-list" id="chat-list-items">
            ${chats.length === 0
              ? `<div class="empty-state" style="padding:2rem;"><div class="empty-icon">💬</div><div class="empty-title">No chats yet</div><div class="empty-desc">Accept a request to start chatting.</div></div>`
              : chats.map(c => this.renderChatListItem(c)).join('')
            }
          </div>
        </div>
        <div id="chat-window-area" class="no-chat-selected">
          <div class="no-chat-icon">💬</div>
          <div class="no-chat-title">Select a conversation</div>
          <p style="font-size:0.85rem;">Choose a chat from the list to start messaging</p>
        </div>
      </div>
    </div>`;
  },

  renderChatListItem(chat) {
    const user = authModule.currentUser;
    const isVendor = user?.role === 'vendor';
    const partner = isVendor ? chat.supplier : chat.vendor;
    const lastMsg = chat.messages?.[chat.messages.length - 1];
    const initials = utils.getInitials(partner?.name || '?');
    const unread = chat.messages?.filter(m => !m.read && m.sender !== user?._id).length || 0;

    return `
    <div class="chat-list-item ${this.currentRequestId === chat.request?._id ? 'active' : ''}"
      onclick="chatModule.openChat('${chat.request?._id}', '${chat._id}', this)">
      <div class="chat-avatar">${initials}</div>
      <div class="chat-list-info">
        <div class="chat-list-name">${utils.escapeHtml(partner?.name || 'Unknown')}</div>
        <div class="chat-list-last">
          ${lastMsg
            ? (lastMsg.type === 'voice'
                ? '🎤 Voice message'
                : utils.escapeHtml(lastMsg.content?.slice(0, 40) || ''))
            : (chat.request?.title || 'No messages yet')
          }
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.3rem;">
        <div class="chat-list-time">${lastMsg ? utils.timeAgo(lastMsg.createdAt) : ''}</div>
        ${unread > 0 ? `<div class="chat-unread">${unread}</div>` : ''}
      </div>
    </div>`;
  },

  async openChat(requestId, chatId, element = null) {
    if (this.currentRequestId) socketManager.leaveChat(this.currentRequestId);

    this.currentRequestId = requestId;
    this.currentChatId = chatId;
    socketManager.joinChat(requestId);

    document.querySelectorAll('.chat-list-item').forEach(el => el.classList.remove('active'));
    if (element) element.classList.add('active');

    const windowArea = document.getElementById('chat-window-area');
    if (!windowArea) return;

    windowArea.className = 'chat-window';
    windowArea.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;flex:1;"><div class="spinner spinner-dark"></div></div>`;

    let chat;
    try {
      const data = await api.get(`/chat/${requestId}`);
      chat = data.chat;
    } catch (err) {
      toast.error('Failed to load chat');
      return;
    }

    const user = authModule.currentUser;
    const isVendor = user?.role === 'vendor';
    const partner = isVendor ? chat.supplier : chat.vendor;

    windowArea.innerHTML = `
      <div class="chat-header">
        <div class="chat-header-info">
          <div class="chat-avatar">${utils.getInitials(partner?.name || '?')}</div>
          <div>
            <div class="chat-header-name">${utils.escapeHtml(partner?.name || 'Partner')}</div>
            <div class="chat-header-status" id="partner-status">
              <span class="online-dot"></span> Online
            </div>
          </div>
        </div>
        <div class="chat-header-actions">
          <button class="btn btn-ghost btn-sm" onclick="requestsModule.showDetail('${chat.request?._id || ''}')">📋 View Request</button>
        </div>
      </div>

      <div class="chat-messages" id="chat-messages-area">
        ${chat.messages.length === 0
          ? `<div class="system-message">Conversation started. Be professional and clear.</div>`
          : this.renderMessages(chat.messages, user._id)
        }
      </div>

      <div id="typing-area" style="padding:0 1.5rem;min-height:22px;"></div>

      <div id="voice-preview" style="padding: 0.8rem 1.5rem;"></div>

      <div class="chat-input-area">
        <div class="chat-input-wrap">
          <textarea class="chat-input" id="chat-input-field" placeholder="Type a message..." rows="1"
            onkeydown="chatModule.handleKeyDown(event)"
            oninput="chatModule.handleTyping()"></textarea>
        </div>

        <button class="chat-send-btn" onclick="chatModule.startRecording()" id="record-btn" title="Start Recording">🎙️</button>
        <button class="chat-send-btn" onclick="chatModule.stopRecording()" id="stop-btn" title="Stop Recording" style="display:none;">⏹️</button>

        <button class="chat-send-btn" onclick="chatModule.sendMessage()" title="Send Message">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>`;

    this.scrollToBottom();
    this.setupSocketListeners();
    document.getElementById('chat-input-field')?.focus();
  },

  renderMessages(messages, userId) {
    let html = '';
    let lastDate = '';

    messages.forEach(msg => {
      const date = utils.formatDate(msg.createdAt);
      if (date !== lastDate) {
        html += `<div class="date-separator">${date}</div>`;
        lastDate = date;
      }

      const isOwn = msg.sender?._id === userId || msg.sender === userId;

      html += `
        <div class="message-group">
          ${!isOwn ? `<div class="message-sender">${utils.escapeHtml(msg.sender?.name || 'Partner')}</div>` : ''}
          <div class="message-row ${isOwn ? 'own' : ''}">
            <div class="message-bubble">
              ${msg.type === 'voice'
                ? `
                  <audio controls preload="auto" style="max-width: 250px;">
                    <source src="${msg.content}" type="audio/webm">
                    Your browser does not support audio.
                  </audio>
                `
                : utils.escapeHtml(msg.content || '')
              }
            </div>
          </div>
          <div class="message-time ${isOwn ? 'own' : ''}">${utils.formatTime(msg.createdAt)}</div>
        </div>`;
    });

    return html;
  },

  setupSocketListeners() {
    socketManager.off('new_message', this._onMessage);
    socketManager.off('user_typing', this._onTyping);

    this._onMessage = (data) => {
      if (data.requestId !== this.currentRequestId) return;

      const area = document.getElementById('chat-messages-area');
      if (!area) return;

      const user = authModule.currentUser;
      const isOwn = data.message.sender?._id === user?._id || data.message.sender === user?._id;

      const msgHtml = `
        <div class="message-group">
          ${!isOwn ? `<div class="message-sender">${utils.escapeHtml(data.message.sender?.name || 'Partner')}</div>` : ''}
          <div class="message-row ${isOwn ? 'own' : ''}">
            <div class="message-bubble">
              ${data.message.type === 'voice'
                ? `
                  <audio controls preload="auto" style="max-width: 250px;">
                    <source src="${data.message.content}" type="audio/webm">
                    Your browser does not support audio.
                  </audio>
                `
                : utils.escapeHtml(data.message.content || '')
              }
            </div>
          </div>
          <div class="message-time ${isOwn ? 'own' : ''}">${utils.formatTime(data.message.createdAt)}</div>
        </div>`;

      area.insertAdjacentHTML('beforeend', msgHtml);
      this.scrollToBottom();
    };

    this._onTyping = (data) => {
      const typingArea = document.getElementById('typing-area');
      if (!typingArea) return;

      if (data.isTyping) {
        typingArea.innerHTML = `
          <div class="typing-indicator">
            <div class="typing-dots"><span></span><span></span><span></span></div>
            <span>${utils.escapeHtml(data.name)} is typing...</span>
          </div>`;
      } else {
        typingArea.innerHTML = '';
      }
    };

    socketManager.on('new_message', this._onMessage);
    socketManager.on('user_typing', this._onTyping);
  },

  async sendMessage() {
    const input = document.getElementById('chat-input-field');
    const content = input?.value?.trim();

    if (!content || !this.currentRequestId) return;

    input.value = '';
    input.style.height = 'auto';
    socketManager.sendTyping(this.currentRequestId, false);

    try {
      await api.post(`/chat/${this.currentRequestId}/message`, {
        content,
        type: 'text'
      });
    } catch (err) {
      toast.error('Failed to send message');
      if (input) input.value = content;
    }
  },

  async startRecording() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast.error("Your browser does not support microphone recording");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 44100
        }
      });

      this.recordingStream = stream;
      this.audioChunks = [];
      this.audioBlob = null;
      this.audioUrl = null;

      let mimeType = '';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      }

      this.mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const finalMimeType = this.mediaRecorder.mimeType || mimeType || 'audio/webm';
        this.audioBlob = new Blob(this.audioChunks, { type: finalMimeType });

        if (this.audioBlob.size < 1000) {
          toast.error("Recorded audio is too small. Speak louder and try again.");
        }

        this.audioUrl = URL.createObjectURL(this.audioBlob);

        const preview = document.getElementById('voice-preview');
        if (preview) {
          preview.innerHTML = `
            <div style="display:flex;align-items:center;gap:1rem;background:#fff3cd;padding:0.75rem 1rem;border-radius:12px;flex-wrap:wrap;">
              <audio id="preview-audio-player" controls preload="auto" style="max-width: 250px;">
                <source src="${this.audioUrl}" type="${finalMimeType}">
                Your browser does not support audio.
              </audio>
              <button class="btn btn-sm btn-primary" onclick="chatModule.sendVoiceMessage()">Send Voice</button>
              <button class="btn btn-sm btn-secondary" onclick="chatModule.clearVoicePreview()">Cancel</button>
            </div>
          `;

          const player = document.getElementById('preview-audio-player');
          if (player) {
            player.volume = 1.0;
            player.muted = false;
            player.load();
          }
        }

        if (this.recordingStream) {
          this.recordingStream.getTracks().forEach(track => track.stop());
          this.recordingStream = null;
        }

        document.getElementById('record-btn').style.display = 'inline-flex';
        document.getElementById('stop-btn').style.display = 'none';
        this.isRecording = false;

        toast.success("Recording ready. Click play to hear.");
      };

      this.mediaRecorder.start(250);
      this.isRecording = true;

      document.getElementById('record-btn').style.display = 'none';
      document.getElementById('stop-btn').style.display = 'inline-flex';

      toast.success("Recording started...");
    } catch (err) {
      console.error("Mic access error:", err);
      toast.error("Microphone permission denied or not working");
    }
  },

  stopRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
      toast.success("Recording stopped");
    }
  },

  clearVoicePreview() {
    const preview = document.getElementById('voice-preview');
    if (preview) preview.innerHTML = '';

    if (this.audioUrl) {
      URL.revokeObjectURL(this.audioUrl);
    }

    this.audioBlob = null;
    this.audioUrl = null;
    this.audioChunks = [];

    if (this.recordingStream) {
      this.recordingStream.getTracks().forEach(track => track.stop());
      this.recordingStream = null;
    }
  },

  async sendVoiceMessage() {
    if (!this.audioBlob || !this.currentRequestId) {
      toast.error("No voice recording found");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("audio", this.audioBlob, "voice-message.webm");
      formData.append("type", "voice");

      const token = localStorage.getItem("token");

      const response = await fetch(`${api.baseUrl}/chat/${this.currentRequestId}/voice`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error("Failed to upload voice");
      }

      this.clearVoicePreview();
      toast.success("Voice message sent");
    } catch (err) {
      console.error("Voice send error:", err);
      toast.error("Failed to send voice message");
    }
  },

  handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }

    const ta = event.target;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  },

  handleTyping() {
    if (!this.currentRequestId) return;

    socketManager.sendTyping(this.currentRequestId, true);

    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => {
      socketManager.sendTyping(this.currentRequestId, false);
    }, 1500);
  },

  scrollToBottom() {
    const area = document.getElementById('chat-messages-area');
    if (area) area.scrollTop = area.scrollHeight;
  }
};