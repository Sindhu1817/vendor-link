// dashboard.js - Dashboard module
const dashboardModule = {
  async render() {
    const user = authModule.currentUser;
    if (!user) return '';

    let stats = {};
    let recentRequests = [];
    try {
      const data = await api.get('/dashboard/stats');
      stats = data.stats;
      recentRequests = data.recentRequests || [];
    } catch (err) {
      toast.error('Failed to load dashboard stats');
    }

    const isVendor = user.role === 'vendor';

    return `
    <div class="page-enter">
      <div class="page-header">
        <div class="page-header-left">
          <h1>Dashboard</h1>
          <p>Welcome back, <strong>${utils.escapeHtml(user.name)}</strong> · ${utils.formatDate(new Date())}</p>
        </div>
        ${isVendor ? `
        <button class="btn btn-accent" onclick="requestsModule.showNewRequestModal()">
          ⚡ New Emergency Request
        </button>` : ''}
      </div>

      <div class="welcome-banner">
        <h2>${isVendor ? '🏪 Vendor Control Center' : '🚛 Supplier Operations Hub'}</h2>
        <p>${isVendor
          ? 'Manage your supply requests and connect with trusted suppliers nearby.'
          : 'Browse incoming requests and grow your supply network.'
        }</p>
      </div>

      <div class="stats-grid">
        ${isVendor ? `
          <div class="stat-card card-enter">
            <div class="stat-icon blue">📋</div>
            <div>
              <div class="stat-value">${stats.totalRequests ?? 0}</div>
              <div class="stat-label">Total Requests</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon orange">📡</div>
            <div>
              <div class="stat-value">${stats.pendingRequests ?? 0}</div>
              <div class="stat-label">Pending / Broadcasted</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon green">✅</div>
            <div>
              <div class="stat-value">${stats.acceptedRequests ?? 0}</div>
              <div class="stat-label">Accepted</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon purple">🏆</div>
            <div>
              <div class="stat-value">${stats.completedRequests ?? 0}</div>
              <div class="stat-label">Completed Orders</div>
            </div>
          </div>
        ` : `
          <div class="stat-card card-enter">
            <div class="stat-icon blue">📬</div>
            <div>
              <div class="stat-value">${stats.pendingRequests ?? 0}</div>
              <div class="stat-label">New Requests</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon orange">⚙️</div>
            <div>
              <div class="stat-value">${stats.inProgressRequests ?? 0}</div>
              <div class="stat-label">In Progress</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon green">✅</div>
            <div>
              <div class="stat-value">${stats.completedRequests ?? 0}</div>
              <div class="stat-label">Completed</div>
            </div>
          </div>
          <div class="stat-card card-enter">
            <div class="stat-icon purple">💬</div>
            <div>
              <div class="stat-value">${stats.activeChats ?? 0}</div>
              <div class="stat-label">Active Chats</div>
            </div>
          </div>
        `}
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div class="card-title">Recent Requests</div>
            <button class="btn btn-ghost btn-sm" onclick="window.app.navigate('requests')">View All →</button>
          </div>
          <div class="card-body" style="padding:0;">
            ${recentRequests.length === 0 ? `
              <div class="empty-state">
                <div class="empty-icon">📭</div>
                <div class="empty-title">No requests yet</div>
                <div class="empty-desc">${isVendor ? 'Create your first emergency request to get started.' : 'Incoming requests from nearby vendors will appear here.'}</div>
              </div>
            ` : recentRequests.map(r => `
              <div class="activity-item" onclick="window.app.navigate('requests')" style="cursor:pointer; padding: 1rem 1.5rem;">
                <div class="activity-dot ${this.statusColor(r.status)}"></div>
                <div class="activity-content">
                  <div class="activity-title">${utils.escapeHtml(r.title)}</div>
                  <div style="display:flex;gap:0.75rem;align-items:center;margin-top:0.2rem;">
                    ${utils.statusBadge(r.status)}
                    <span class="activity-time">${utils.timeAgo(r.createdAt)}</span>
                    ${isVendor && r.supplier ? `<span style="font-size:0.78rem;color:var(--text-muted)">→ ${utils.escapeHtml(r.supplier.name)}</span>` : ''}
                    ${!isVendor && r.vendor ? `<span style="font-size:0.78rem;color:var(--text-muted)">from ${utils.escapeHtml(r.vendor.name)}</span>` : ''}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Quick Actions</div>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:0.75rem;">
            ${isVendor ? `
              <button class="btn btn-accent btn-full" onclick="requestsModule.showNewRequestModal()">⚡ Emergency Request</button>
              <button class="btn btn-outline btn-full" onclick="window.app.navigate('requests')">📋 My Requests</button>
              <button class="btn btn-ghost btn-full" onclick="window.app.navigate('history')">📜 Order History</button>
              <button class="btn btn-ghost btn-full" onclick="window.app.navigate('chat')">💬 My Chats</button>
            ` : `
              <button class="btn btn-primary btn-full" onclick="window.app.navigate('requests')">📬 View Requests</button>
              <button class="btn btn-outline btn-full" onclick="window.app.navigate('history')">📜 Order History</button>
              <button class="btn btn-ghost btn-full" onclick="window.app.navigate('chat')">💬 My Chats</button>
            `}
          </div>
          <div class="card-footer">
            <div style="font-size:0.78rem;color:var(--text-muted);">
              <span class="online-dot"></span> Connected · <span id="live-time"></span>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  },

  statusColor(status) {
    const map = {
      pending: 'orange', broadcasted: 'blue', accepted: 'green',
      in_progress: 'blue', completed: 'green', cancelled: '', expired: 'red'
    };
    return map[status] || '';
  },

  startClock() {
    const el = document.getElementById('live-time');
    if (!el) return;
    const tick = () => {
      if (!document.getElementById('live-time')) return;
      el.textContent = new Date().toLocaleTimeString('en-IN');
      setTimeout(tick, 1000);
    };
    tick();
  }
};
