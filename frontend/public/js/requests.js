// requests.js - Requests module
const requestsModule = {
  currentFilter: 'all',
  isRecording: false,
  mediaRecorder: null,
  audioChunks: [],
  emergencyQueue: [],

  async render(page = 'list') {
    if (page === 'list') return this.renderList();
    return this.renderList();
  },

  async renderList() {
    const user = authModule.currentUser;
    const isVendor = user?.role === 'vendor';

    let requests = [];
    try {
      const data = await api.get('/requests');
      requests = data.requests || [];
    } catch (err) {
      toast.error('Failed to load requests');
    }

    return `
    <div class="page-enter">
      <div class="page-header">
        <div class="page-header-left">
          <h1>${isVendor ? 'My Requests' : 'Incoming Requests'}</h1>
          <p>${isVendor ? 'Manage and track your supply requests' : 'Browse and accept supply requests from vendors'}</p>
        </div>
        ${isVendor ? `<button class="btn btn-accent" onclick="requestsModule.showNewRequestModal()">⚡ New Request</button>` : ''}
      </div>

      <div id="emergency-notifications"></div>

      <div class="requests-toolbar">
        <div class="requests-filters">
          ${['all','pending','broadcasted','accepted','in_progress','completed'].map(f => `
            <button class="filter-btn ${this.currentFilter === f ? 'active' : ''}"
              onclick="requestsModule.setFilter('${f}', ${JSON.stringify(requests)})">
              ${f === 'all' ? 'All' : f.replace('_',' ').replace(/\b\w/g, c => c.toUpperCase())}
            </button>
          `).join('')}
        </div>
        <div style="font-size:0.82rem;color:var(--text-muted);">${requests.length} total</div>
      </div>

      <div id="requests-list">
        ${this.renderRequestCards(requests)}
      </div>
    </div>`;
  },

  renderRequestCards(requests) {
    const filtered = this.currentFilter === 'all'
      ? requests
      : requests.filter(r => r.status === this.currentFilter);

    if (filtered.length === 0) {
      return `<div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-title">No requests found</div>
        <div class="empty-desc">No requests match the current filter.</div>
      </div>`;
    }

    return filtered.map(r => this.renderRequestCard(r)).join('');
  },

  renderRequestCard(r) {
    const user = authModule.currentUser;
    const isVendor = user?.role === 'vendor';
    const partnerName = isVendor ? (r.supplier?.companyName || r.supplier?.name || 'Awaiting supplier') : (r.vendor?.companyName || r.vendor?.name || 'Unknown vendor');

    return `
    <div class="request-card urgency-${r.urgency}" onclick="requestsModule.showDetail('${r._id}')">
      <div class="request-card-header">
        <div>
          <div class="request-card-title">${utils.escapeHtml(r.title)}</div>
          <div class="request-card-meta">
            <span class="meta-item">📁 ${utils.categoryLabel(r.category)}</span>
            ${r.quantity ? `<span class="meta-item">📦 ${utils.escapeHtml(r.quantity)}</span>` : ''}
            ${r.budget ? `<span class="meta-item">💰 ${utils.escapeHtml(r.budget)}</span>` : ''}
            <span class="meta-item">🕒 ${utils.timeAgo(r.createdAt)}</span>
            ${r.requestType === 'voice' ? '<span class="meta-item">🎙️ Voice</span>' : ''}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.4rem;">
          ${utils.statusBadge(r.status)}
          ${utils.urgencyBadge(r.urgency)}
        </div>
      </div>
      <div class="request-card-desc">${utils.escapeHtml(r.description)}</div>
      <div class="request-card-footer">
        <div style="font-size:0.8rem;color:var(--text-muted);">
          ${isVendor ? `🚛 ${partnerName}` : `🏪 ${partnerName}`}
        </div>
        <div class="request-card-actions" onclick="event.stopPropagation()">
          ${!isVendor && ['pending','broadcasted'].includes(r.status) ? `
            <button class="btn btn-success btn-sm" onclick="event.stopPropagation();requestsModule.acceptRequest('${r._id}')">✅ Accept</button>
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();requestsModule.rejectRequest('${r._id}')">❌ Reject</button>
          ` : ''}
          ${r.status === 'accepted' || r.status === 'in_progress' ? `
            <button class="btn btn-outline btn-sm" onclick="event.stopPropagation();window.app.navigate('chat')">💬 Chat</button>
          ` : ''}
          ${isVendor && r.status === 'in_progress' ? `
            <button class="btn btn-success btn-sm" onclick="event.stopPropagation();requestsModule.updateStatus('${r._id}','completed')">Mark Complete</button>
          ` : ''}
        </div>
      </div>
    </div>`;
  },

  setFilter(filter, requests) {
    this.currentFilter = filter;
    document.querySelectorAll('.filter-btn').forEach(el => {
      el.classList.toggle('active', el.textContent.trim().toLowerCase().replace(' ', '_') === filter || (filter === 'all' && el.textContent.trim() === 'All'));
    });
    const listEl = document.getElementById('requests-list');
    if (listEl) listEl.innerHTML = this.renderRequestCards(requests);
  },

  async showDetail(id) {
    let request;
    try {
      const data = await api.get(`/requests/${id}`);
      request = data.request;
    } catch (err) {
      toast.error('Failed to load request details');
      return;
    }

    const isVendor = authModule.currentUser?.role === 'vendor';
    const statuses = ['pending','broadcasted','accepted','in_progress','completed'];
    const currentIdx = statuses.indexOf(request.status);

    const m = utils.modal(`
      <div class="modal-header">
        <div class="modal-title">📋 Request Details</div>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1.25rem;">
          ${utils.statusBadge(request.status)} ${utils.urgencyBadge(request.urgency)}
          <span class="badge" style="background:var(--gray-100);color:var(--gray-600);">📁 ${utils.categoryLabel(request.category)}</span>
        </div>
        <h2 style="font-family:var(--font-display);font-size:1.2rem;font-weight:800;margin-bottom:0.75rem;">${utils.escapeHtml(request.title)}</h2>
        <p style="color:var(--text-secondary);font-size:0.9rem;line-height:1.7;margin-bottom:1.5rem;">${utils.escapeHtml(request.description)}</p>

        <div class="detail-grid" style="margin-bottom:1.5rem;">
          ${request.quantity ? `<div><div class="detail-label">Quantity</div><div class="detail-value">${utils.escapeHtml(request.quantity)}</div></div>` : ''}
          ${request.budget ? `<div><div class="detail-label">Budget</div><div class="detail-value">${utils.escapeHtml(request.budget)}</div></div>` : ''}
          <div><div class="detail-label">Created</div><div class="detail-value">${utils.formatDateTime(request.createdAt)}</div></div>
          ${request.estimatedDelivery ? `<div><div class="detail-label">Est. Delivery</div><div class="detail-value">${utils.escapeHtml(request.estimatedDelivery)}</div></div>` : ''}
          ${isVendor && request.supplier ? `<div><div class="detail-label">Supplier</div><div class="detail-value">${utils.escapeHtml(request.supplier.name)}<br><small style="color:var(--text-muted)">${request.supplier.phone || ''}</small></div></div>` : ''}
          ${!isVendor && request.vendor ? `<div><div class="detail-label">Vendor</div><div class="detail-value">${utils.escapeHtml(request.vendor.name)}<br><small style="color:var(--text-muted)">${request.vendor.address || ''}</small></div></div>` : ''}
        </div>

        <div class="detail-label" style="margin-bottom:0.75rem;">Progress</div>
        <div class="status-timeline">
          ${statuses.map((s, i) => `
            <div class="timeline-step ${i < currentIdx ? 'done' : ''} ${i === currentIdx ? 'active' : ''}">
              <div class="timeline-dot">${i < currentIdx ? '✓' : i + 1}</div>
              <div class="timeline-content">
                <div class="timeline-title">${s.replace('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="modal-footer">
        ${!isVendor && ['pending','broadcasted'].includes(request.status) ? `
          <button class="btn btn-success" onclick="requestsModule.acceptRequest('${request._id}');this.closest('.modal-overlay').remove()">✅ Accept</button>
          <button class="btn btn-ghost" onclick="requestsModule.rejectRequest('${request._id}');this.closest('.modal-overlay').remove()">❌ Reject</button>
        ` : ''}
        ${(request.status === 'accepted' || request.status === 'in_progress') ? `
          <button class="btn btn-primary" onclick="window.app.navigate('chat');this.closest('.modal-overlay').remove()">💬 Open Chat</button>
        ` : ''}
        ${isVendor && request.status === 'accepted' ? `
          <button class="btn btn-outline" onclick="requestsModule.updateStatus('${request._id}','in_progress');this.closest('.modal-overlay').remove()">▶ Start</button>
        ` : ''}
        ${isVendor && request.status === 'in_progress' ? `
          <button class="btn btn-success" onclick="requestsModule.updateStatus('${request._id}','completed');this.closest('.modal-overlay').remove()">🏆 Complete</button>
        ` : ''}
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Close</button>
      </div>
    `);
  },

  showNewRequestModal() {
    const m = utils.modal(`
      <div class="modal-header">
        <div class="modal-title">⚡ New Emergency Request</div>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        <div id="new-req-error"></div>

        <div style="display:flex;gap:0.75rem;margin-bottom:1.25rem;">
          <button class="tab-btn active" id="tab-text" onclick="requestsModule.switchTab('text')">✏️ Text</button>
          <button class="tab-btn" id="tab-voice" onclick="requestsModule.switchTab('voice')">🎙️ Voice</button>
        </div>

        <div id="text-form">
          <div class="form-group">
            <label class="form-label">Request Title *</label>
            <input type="text" id="req-title" class="form-control" placeholder="e.g. Urgent: 50kg Rice Required" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Category</label>
              <select id="req-category" class="form-control">
                <option value="raw_materials">Raw Materials</option>
                <option value="packaging">Packaging</option>
                <option value="equipment">Equipment</option>
                <option value="logistics">Logistics</option>
                <option value="food_supplies">Food Supplies</option>
                <option value="electronics">Electronics</option>
                <option value="chemicals">Chemicals</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Urgency Level</label>
              <select id="req-urgency" class="form-control">
                <option value="low">🟢 Low</option>
                <option value="medium" selected>🔵 Medium</option>
                <option value="high">🟠 High</option>
                <option value="critical">🔴 Critical</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Description *</label>
            <textarea id="req-desc" class="form-control" placeholder="Describe what you need, quality requirements, delivery details..."></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Quantity</label>
              <input type="text" id="req-quantity" class="form-control" placeholder="e.g. 50 kg, 100 units" />
            </div>
            <div class="form-group">
              <label class="form-label">Budget</label>
              <input type="text" id="req-budget" class="form-control" placeholder="e.g. ₹5,000" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Estimated Delivery</label>
            <input type="text" id="req-delivery" class="form-control" placeholder="e.g. Within 2 hours" />
          </div>
        </div>

        <div id="voice-form" style="display:none;">
          <div class="voice-recorder" id="voice-recorder-ui">
            <button class="voice-btn" id="voice-record-btn" onclick="requestsModule.toggleRecording()">🎙️</button>
            <p id="voice-status" style="font-weight:600;color:var(--text-secondary);">Click to start recording</p>
            <p style="font-size:0.8rem;color:var(--text-muted);margin-top:0.4rem;" id="voice-time"></p>
          </div>
          <div id="voice-preview" style="display:none;margin-top:1rem;"></div>
          <div class="form-group" style="margin-top:1rem;">
            <label class="form-label">Request Title *</label>
            <input type="text" id="req-voice-title" class="form-control" placeholder="Brief title for this request" />
          </div>
        </div>

        <div class="alert alert-info" style="margin-top:1rem;">
          ⏱️ Suppliers have <strong>2 minutes</strong> to accept your request after it's broadcasted.
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
        <button class="btn btn-accent" id="submit-req-btn" onclick="requestsModule.submitRequest()">⚡ Broadcast Request</button>
      </div>
    `);
  },

  currentTab: 'text',

  switchTab(tab) {
    this.currentTab = tab;
    document.getElementById('text-form').style.display = tab === 'text' ? 'block' : 'none';
    document.getElementById('voice-form').style.display = tab === 'voice' ? 'block' : 'none';
    document.getElementById('tab-text').classList.toggle('active', tab === 'text');
    document.getElementById('tab-voice').classList.toggle('active', tab === 'voice');
  },

  async toggleRecording() {
    if (!this.isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.audioChunks = [];
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = e => this.audioChunks.push(e.data);
        this.mediaRecorder.onstop = () => {
          const blob = new Blob(this.audioChunks, { type: 'audio/wav' });
          const url = URL.createObjectURL(blob);
          const preview = document.getElementById('voice-preview');
          if (preview) {
            preview.style.display = 'block';
            preview.innerHTML = `<audio controls src="${url}" style="width:100%;"></audio>`;
          }
        };
        this.mediaRecorder.start();
        this.isRecording = true;
        const btn = document.getElementById('voice-record-btn');
        const status = document.getElementById('voice-status');
        if (btn) { btn.textContent = '⏹️'; btn.classList.add('recording'); }
        if (status) status.textContent = 'Recording... Click to stop';
        let secs = 0;
        this.recordingTimer = setInterval(() => {
          secs++;
          const el = document.getElementById('voice-time');
          if (el) el.textContent = `${Math.floor(secs/60).toString().padStart(2,'0')}:${(secs%60).toString().padStart(2,'0')}`;
        }, 1000);
      } catch (err) {
        toast.error('Microphone access denied');
      }
    } else {
      this.mediaRecorder?.stop();
      this.mediaRecorder?.stream?.getTracks().forEach(t => t.stop());
      this.isRecording = false;
      clearInterval(this.recordingTimer);
      const btn = document.getElementById('voice-record-btn');
      const status = document.getElementById('voice-status');
      if (btn) { btn.textContent = '🎙️'; btn.classList.remove('recording'); }
      if (status) status.textContent = 'Recording saved! You can re-record.';
    }
  },

  async submitRequest() {
    const errEl = document.getElementById('new-req-error');
    const btn = document.getElementById('submit-req-btn');

    const isVoice = this.currentTab === 'voice';
    const title = isVoice
      ? document.getElementById('req-voice-title')?.value?.trim()
      : document.getElementById('req-title')?.value?.trim();
    const description = isVoice ? 'Voice request submitted' : document.getElementById('req-desc')?.value?.trim();

    if (!title) {
      errEl.innerHTML = '<div class="alert alert-danger">Title is required.</div>';
      return;
    }

    btn.innerHTML = '<div class="spinner"></div> Broadcasting...';
    btn.disabled = true;

    let latitude = 0, longitude = 0;
    try {
      const pos = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      latitude = pos.coords.latitude;
      longitude = pos.coords.longitude;
    } catch {}

    const payload = {
      title,
      description,
      category: document.getElementById('req-category')?.value || 'other',
      urgency: document.getElementById('req-urgency')?.value || 'medium',
      quantity: document.getElementById('req-quantity')?.value || '',
      budget: document.getElementById('req-budget')?.value || '',
      estimatedDelivery: document.getElementById('req-delivery')?.value || '',
      requestType: isVoice ? 'voice' : 'text',
      latitude, longitude
    };

    try {
      const data = await api.post('/requests', payload);
      document.querySelector('.modal-overlay')?.remove();
      toast.success(`✅ Request broadcasted to ${data.nearbyCount} nearby suppliers!`);
      window.app.navigate('requests');
    } catch (err) {
      errEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      btn.innerHTML = '⚡ Broadcast Request';
      btn.disabled = false;
    }
  },

  async acceptRequest(id) {
    try {
      const data = await api.put(`/requests/${id}/accept`, {});
      toast.success('✅ Request accepted! Chat room created.');
      window.app.navigate('requests');
    } catch (err) {
      toast.error(err.message);
    }
  },

  async rejectRequest(id) {
    try {
      await api.put(`/requests/${id}/reject`, {});
      toast.info('Request rejected.');
      window.app.navigate('requests');
    } catch (err) {
      toast.error(err.message);
    }
  },

  async updateStatus(id, status) {
    try {
      await api.put(`/requests/${id}/status`, { status });
      toast.success(`Status updated to ${status}`);
      window.app.navigate('requests');
    } catch (err) {
      toast.error(err.message);
    }
  },

  showEmergencyNotification(data) {
    const container = document.getElementById('emergency-notifications');
    if (!container) {
      // Store for later
      this.emergencyQueue.push(data);
      return;
    }
    const { request, expiresAt } = data;
    const el = document.createElement('div');
    el.className = 'emergency-card';
    el.id = `emerg-${request._id}`;
    el.innerHTML = `
      <div class="emergency-badge">🚨 New Emergency Request</div>
      <div class="emergency-title">${utils.escapeHtml(request.title)}</div>
      <div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:0.5rem;">${utils.escapeHtml(request.description?.slice(0,120))}...</div>
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.5rem;">
        ${utils.urgencyBadge(request.urgency)}
        <span class="meta-item" style="font-size:0.8rem;">🏪 ${utils.escapeHtml(request.vendor?.name || 'Vendor')}</span>
      </div>
      <div style="display:flex;align-items:center;gap:1rem;background:var(--danger-bg);border-radius:var(--radius-sm);padding:0.5rem 0.85rem;margin-bottom:0.5rem;">
        <span style="font-size:0.82rem;color:var(--danger);font-weight:600;">⏰ Accept within:</span>
        <span id="cd-${request._id}" class="countdown-time" style="font-size:1.1rem;"></span>
      </div>
      <div class="emergency-actions">
        <button class="btn btn-success" onclick="requestsModule.acceptRequest('${request._id}');document.getElementById('emerg-${request._id}')?.remove()">✅ Accept Now</button>
        <button class="btn btn-ghost" onclick="requestsModule.rejectRequest('${request._id}');document.getElementById('emerg-${request._id}')?.remove()">❌ Reject</button>
      </div>
    `;
    container.prepend(el);

    utils.countdown(
      expiresAt,
      (m, s) => {
        const cdEl = document.getElementById(`cd-${request._id}`);
        if (cdEl) cdEl.textContent = `${m}:${s.toString().padStart(2,'0')}`;
      },
      () => {
        el.remove();
        toast.warning('Request expired — window closed.');
      }
    );
  },

  async renderHistory() {
    let history = [];
    try {
      const data = await api.get('/requests/history/all');
      history = data.history || [];
    } catch (err) {
      toast.error('Failed to load order history');
    }

    return `
    <div class="page-enter">
      <div class="page-header">
        <div class="page-header-left">
          <h1>Order History</h1>
          <p>All completed and cancelled orders</p>
        </div>
      </div>
      <div class="card">
        <div class="card-body" style="padding:0;">
          ${history.length === 0 ? `
            <div class="empty-state">
              <div class="empty-icon">📜</div>
              <div class="empty-title">No order history</div>
              <div class="empty-desc">Completed and cancelled orders will appear here.</div>
            </div>
          ` : `
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Partner</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  ${history.map(r => {
                    const isVendor = authModule.currentUser?.role === 'vendor';
                    const partner = isVendor ? r.supplier : r.vendor;
                    return `
                    <tr>
                      <td><strong>${utils.escapeHtml(r.title)}</strong></td>
                      <td>${utils.escapeHtml(partner?.name || '—')}</td>
                      <td>${utils.categoryLabel(r.category)}</td>
                      <td>${utils.statusBadge(r.status)}</td>
                      <td>${utils.formatDate(r.completedAt || r.createdAt)}</td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    </div>`;
  }
};

window.requestsModule = requestsModule;
