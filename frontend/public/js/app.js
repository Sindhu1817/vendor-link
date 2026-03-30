// app.js - Main application controller
const app = {
  currentPage: 'dashboard',

  async init() {
    authModule.init();

    // Hide loader after brief delay
    setTimeout(() => {
      const loader = document.getElementById('loading-screen');
      const main = document.getElementById('main-content');
      if (loader) loader.style.display = 'none';
      if (main) main.style.display = 'block';
    }, 2000);

    if (!authModule.isLoggedIn()) {
      this.showAuth();
      return;
    }

    // Connect socket
    socketManager.connect(api.token);

    // Update location if available
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        socketManager.updateLocation(pos.coords.latitude, pos.coords.longitude);
      });
    }

    await this.renderApp();
    this.navigate(this.currentPage);
  },

  showAuth(page = 'login') {
    const main = document.getElementById('main-content');
    if (main) {
      main.innerHTML = page === 'login' ? authModule.renderLogin() : authModule.renderRegister();
    }
  },

  showPage(page) {
    this.showAuth(page);
  },

  async renderApp() {
    const user = authModule.currentUser;
    const main = document.getElementById('main-content');
    if (!main || !user) return;

    main.innerHTML = `
    <div class="app-shell">
      <nav class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <div class="brand-icon">V</div>
          <div>
            <div class="brand-name">VendorLink</div>
            <div class="brand-tagline">Supply Chain Platform</div>
          </div>
        </div>

        <div class="sidebar-nav">
          <div class="nav-section">
            <div class="nav-label">Main</div>
            <div class="nav-item active" data-page="dashboard" onclick="window.app.navigate('dashboard')">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              Dashboard
            </div>
            <div class="nav-item" data-page="requests" onclick="window.app.navigate('requests')">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              ${user.role === 'vendor' ? 'My Requests' : 'Incoming Requests'}
            </div>
            <div class="nav-item" data-page="chat" onclick="window.app.navigate('chat')">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              Messages
              <span class="nav-badge" id="unread-badge" style="display:none;">0</span>
            </div>
          </div>

          <div class="nav-section">
            <div class="nav-label">Records</div>
            <div class="nav-item" data-page="history" onclick="window.app.navigate('history')">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="12 8 12 12 14 14"></polyline><path d="M3.05 11a9 9 0 1 0 .5-4.5"></path><polyline points="3 3 3 7 7 7"></polyline></svg>
              Order History
            </div>
            <div class="nav-item" data-page="profile" onclick="window.app.navigate('profile')">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              My Profile
            </div>
          </div>

          ${user.role === 'vendor' ? `
          <div class="nav-section">
            <div class="nav-label">Quick Action</div>
            <div class="nav-item" onclick="requestsModule.showNewRequestModal()" style="background:rgba(244,160,35,0.15);color:var(--accent-light);">
              <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
              Emergency Request
            </div>
          </div>` : ''}
        </div>

        <div class="sidebar-footer">
          <div class="user-card" onclick="window.app.navigate('profile')">
            <div class="user-avatar">${utils.getInitials(user.name)}</div>
            <div class="user-info">
              <div class="user-name">${utils.escapeHtml(user.name)}</div>
              <div class="user-role">${user.role} · ${utils.escapeHtml(user.companyName || '')}</div>
            </div>
          </div>
        </div>
      </nav>

      <div class="main-content">
        <header class="topbar">
          <div class="topbar-title" id="topbar-title">Dashboard</div>
          <div class="topbar-right">
            <button class="topbar-notif" id="notif-btn" title="Notifications">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
              <span class="notif-dot" id="notif-dot" style="display:none;"></span>
            </button>
            <button class="btn btn-ghost btn-sm" onclick="authModule.logout()">Sign Out</button>
          </div>
        </header>
        <div class="page-content" id="page-content">
          <div class="empty-state"><div class="spinner spinner-dark"></div></div>
        </div>
      </div>
    </div>`;
  },

  async navigate(page) {
    this.currentPage = page;

    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });

    // Update topbar title
    const titles = {
      dashboard: 'Dashboard', requests: 'Requests',
      chat: 'Messages', history: 'Order History', profile: 'My Profile'
    };
    const titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = titles[page] || page;

    const content = document.getElementById('page-content');
    if (!content) return;
    content.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;min-height:200px;"><div class="spinner spinner-dark"></div></div>`;

    let html = '';
    try {
      switch (page) {
        case 'dashboard':
          html = await dashboardModule.render();
          break;
        case 'requests':
          html = await requestsModule.render();
          break;
        case 'chat':
          html = await chatModule.render();
          break;
        case 'history':
          html = await requestsModule.renderHistory();
          break;
        case 'profile':
          html = this.renderProfile();
          break;
        default:
          html = await dashboardModule.render();
      }
    } catch (err) {
      html = `<div class="alert alert-danger">Failed to load page: ${err.message}</div>`;
    }

    content.innerHTML = html;

    if (page === 'dashboard') dashboardModule.startClock();
  },

  refreshPage() {
    this.navigate(this.currentPage);
  },

  renderProfile() {
    const user = authModule.currentUser;
    return `
    <div class="page-enter">
      <div class="page-header">
        <div class="page-header-left">
          <h1>My Profile</h1>
          <p>Manage your account information</p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:1.5rem;">
        <div class="card">
          <div class="card-body" style="text-align:center;">
            <div style="width:80px;height:80px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--primary-light));display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:2rem;color:#fff;margin:0 auto 1rem;">${utils.getInitials(user.name)}</div>
            <div style="font-family:var(--font-display);font-weight:700;font-size:1.1rem;">${utils.escapeHtml(user.name)}</div>
            <div style="color:var(--text-muted);font-size:0.85rem;margin-top:0.25rem;">${user.email}</div>
            <div style="margin-top:0.75rem;">${utils.statusBadge('accepted')} <span class="badge badge-medium" style="text-transform:capitalize;">${user.role}</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Account Details</div></div>
          <div class="card-body">
            <div id="profile-error"></div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Full Name</label>
                <input type="text" id="profile-name" class="form-control" value="${utils.escapeHtml(user.name)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Phone</label>
                <input type="text" id="profile-phone" class="form-control" value="${utils.escapeHtml(user.phone || '')}" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Email Address</label>
              <input type="email" class="form-control" value="${utils.escapeHtml(user.email)}" disabled />
              <div class="form-hint">Email cannot be changed</div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Company Name</label>
                <input type="text" id="profile-company" class="form-control" value="${utils.escapeHtml(user.companyName || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Address / City</label>
                <input type="text" id="profile-address" class="form-control" value="${utils.escapeHtml(user.address || '')}" />
              </div>
            </div>
            <div style="display:flex;gap:0.75rem;margin-top:0.5rem;">
              <button class="btn btn-primary" onclick="window.app.saveProfile()">Save Changes</button>
              <button class="btn btn-ghost" onclick="window.app.navigate('dashboard')">Cancel</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  },

  async saveProfile() {
    const name = document.getElementById('profile-name')?.value?.trim();
    const phone = document.getElementById('profile-phone')?.value?.trim();
    const companyName = document.getElementById('profile-company')?.value?.trim();
    const address = document.getElementById('profile-address')?.value?.trim();
    const errEl = document.getElementById('profile-error');

    try {
      const data = await api.put('/auth/profile', { name, phone, companyName, address });
      authModule.currentUser = data.user;
      localStorage.setItem('vl_user', JSON.stringify(data.user));
      toast.success('Profile updated successfully!');
      this.renderApp().then(() => this.navigate('profile'));
    } catch (err) {
      if (errEl) errEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  }
};

window.app = app;

// Set io on express app (backend sets this separately, but let's link socket to requests route via io)
// Frontend app init
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});
