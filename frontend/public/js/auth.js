// auth.js - Authentication module
const authModule = {
  currentUser: null,

  init() {
    this.currentUser = JSON.parse(localStorage.getItem('vl_user') || 'null');
    api.token = localStorage.getItem('vl_token');
  },

  isLoggedIn() {
    return !!(this.currentUser && api.token);
  },

  async login(email, password, role) {
    const data = await api.post('/auth/login', { email, password, role });
    this.currentUser = data.user;
    api.setToken(data.token);
    localStorage.setItem('vl_user', JSON.stringify(data.user));
    socketManager.connect(data.token);
    return data;
  },

  async register(formData) {
    const data = await api.post('/auth/register', formData);
    this.currentUser = data.user;
    api.setToken(data.token);
    localStorage.setItem('vl_user', JSON.stringify(data.user));
    socketManager.connect(data.token);
    return data;
  },

  logout() {
    this.currentUser = null;
    api.setToken(null);
    localStorage.removeItem('vl_user');
    socketManager.disconnect();
    window.app.showAuth();
  },

  renderLogin() {
    return `
    <div class="auth-page">
      <div class="auth-left">
        <div class="auth-brand">
          <div class="auth-brand-logo"><span>V</span>endorLink</div>
          <div class="auth-brand-sub">Smart Supply Chain Management</div>
        </div>
        <div class="auth-features">
          <div class="auth-feature">
            <div class="feature-icon">⚡</div>
            <div class="feature-text">
              <h4>Emergency Requests</h4>
              <p>Broadcast urgent supply needs instantly</p>
            </div>
          </div>
          <div class="auth-feature">
            <div class="feature-icon">📍</div>
            <div class="feature-text">
              <h4>Location-Based Matching</h4>
              <p>Connect with nearby suppliers automatically</p>
            </div>
          </div>
          <div class="auth-feature">
            <div class="feature-icon">⏱️</div>
            <div class="feature-text">
              <h4>2-Minute Accept Window</h4>
              <p>Fast response system for urgent needs</p>
            </div>
          </div>
          <div class="auth-feature">
            <div class="feature-icon">💬</div>
            <div class="feature-text">
              <h4>Real-Time Chat</h4>
              <p>Communicate directly with your partners</p>
            </div>
          </div>
        </div>
        <div class="auth-credit">Developed by Sindhu Gandi</div>
      </div>
      <div class="auth-right">
        <div class="auth-box">
          <div class="auth-box-title">Welcome back</div>
          <div class="auth-box-sub">Sign in to your VendorLink account</div>

          <div id="auth-error"></div>

          <div class="role-selector">
            <div class="role-card selected" data-role="vendor" onclick="authModule.selectRole('vendor')">
              <div class="role-emoji">🏪</div>
              <h4>Vendor</h4>
              <p>I need supplies</p>
            </div>
            <div class="role-card" data-role="supplier" onclick="authModule.selectRole('supplier')">
              <div class="role-emoji">🚛</div>
              <h4>Supplier</h4>
              <p>I provide supplies</p>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" id="login-email" class="form-control" placeholder="you@company.com" />
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" id="login-password" class="form-control" placeholder="••••••••" />
          </div>

          <button class="btn btn-primary btn-full btn-lg" id="login-btn" onclick="authModule.handleLogin()">
            Sign In
          </button>

          <div class="auth-footer">
            Don't have an account? <a onclick="window.app.showPage('register')">Create one free</a>
          </div>
        </div>
      </div>
    </div>`;
  },

  renderRegister() {
    return `
    <div class="auth-page">
      <div class="auth-left">
        <div class="auth-brand">
          <div class="auth-brand-logo"><span>V</span>endorLink</div>
          <div class="auth-brand-sub">Smart Supply Chain Management</div>
        </div>
        <div class="auth-features">
          <div class="auth-feature">
            <div class="feature-icon">🔐</div>
            <div class="feature-text"><h4>Secure JWT Auth</h4><p>Enterprise-grade security</p></div>
          </div>
          <div class="auth-feature">
            <div class="feature-icon">📊</div>
            <div class="feature-text"><h4>Full Dashboard</h4><p>Track all your orders & requests</p></div>
          </div>
          <div class="auth-feature">
            <div class="feature-icon">🎙️</div>
            <div class="feature-text"><h4>Voice Requests</h4><p>Record emergency requests by voice</p></div>
          </div>
        </div>
        <div class="auth-credit">Developed by Sindhu Gandi</div>
      </div>
      <div class="auth-right">
        <div class="auth-box">
          <div class="auth-box-title">Create Account</div>
          <div class="auth-box-sub">Join VendorLink as a vendor or supplier</div>

          <div id="auth-error"></div>

          <div class="role-selector">
            <div class="role-card selected" data-role="vendor" onclick="authModule.selectRole('vendor')">
              <div class="role-emoji">🏪</div>
              <h4>Vendor</h4>
              <p>I need supplies</p>
            </div>
            <div class="role-card" data-role="supplier" onclick="authModule.selectRole('supplier')">
              <div class="role-emoji">🚛</div>
              <h4>Supplier</h4>
              <p>I provide supplies</p>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Full Name</label>
              <input type="text" id="reg-name" class="form-control" placeholder="John Doe" />
            </div>
            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input type="tel" id="reg-phone" class="form-control" placeholder="+91 9876543210" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" id="reg-email" class="form-control" placeholder="you@company.com" />
          </div>
          <div class="form-group">
            <label class="form-label">Company Name</label>
            <input type="text" id="reg-company" class="form-control" placeholder="Acme Supplies Pvt Ltd" />
          </div>
          <div class="form-group">
            <label class="form-label">Address</label>
            <input type="text" id="reg-address" class="form-control" placeholder="City, State" />
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" id="reg-password" class="form-control" placeholder="Min. 6 characters" />
          </div>

          <button class="btn btn-primary btn-full btn-lg" id="register-btn" onclick="authModule.handleRegister()">
            Create Account
          </button>

          <div class="auth-footer">
            Already have an account? <a onclick="window.app.showPage('login')">Sign in</a>
          </div>
        </div>
      </div>
    </div>`;
  },

  selectedRole: 'vendor',

  selectRole(role) {
    this.selectedRole = role;
    document.querySelectorAll('.role-card').forEach(el => {
      el.classList.toggle('selected', el.dataset.role === role);
    });
  },

  async handleLogin() {
    const email = document.getElementById('login-email')?.value?.trim();
    const password = document.getElementById('login-password')?.value;
    const errEl = document.getElementById('auth-error');

    if (!email || !password) {
      errEl.innerHTML = '<div class="alert alert-danger">Please fill in all fields.</div>';
      return;
    }

    const btn = document.getElementById('login-btn');
    btn.innerHTML = '<div class="spinner"></div> Signing in...';
    btn.disabled = true;
    errEl.innerHTML = '';

    try {
      await this.login(email, password, this.selectedRole);
      toast.success('Welcome back! 👋');
      window.app.init();
    } catch (err) {
      errEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      btn.innerHTML = 'Sign In';
      btn.disabled = false;
    }
  },

  async handleRegister() {
    const name = document.getElementById('reg-name')?.value?.trim();
    const phone = document.getElementById('reg-phone')?.value?.trim();
    const email = document.getElementById('reg-email')?.value?.trim();
    const companyName = document.getElementById('reg-company')?.value?.trim();
    const address = document.getElementById('reg-address')?.value?.trim();
    const password = document.getElementById('reg-password')?.value;
    const errEl = document.getElementById('auth-error');

    if (!name || !email || !password) {
      errEl.innerHTML = '<div class="alert alert-danger">Name, email and password are required.</div>';
      return;
    }

    const btn = document.getElementById('register-btn');
    btn.innerHTML = '<div class="spinner"></div> Creating account...';
    btn.disabled = true;
    errEl.innerHTML = '';

    // Try to get geolocation
    let latitude = 0, longitude = 0;
    try {
      const pos = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      latitude = pos.coords.latitude;
      longitude = pos.coords.longitude;
    } catch {}

    try {
      await this.register({ name, phone, email, password, role: this.selectedRole, companyName, address, latitude, longitude });
      toast.success('Account created successfully! 🎉');
      window.app.init();
    } catch (err) {
      errEl.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      btn.innerHTML = 'Create Account';
      btn.disabled = false;
    }
  }
};
