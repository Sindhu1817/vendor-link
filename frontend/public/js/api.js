// api.js - Centralized API handler
const API_BASE = '/api';

const api = {
  token: localStorage.getItem('vl_token') || null,

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('vl_token', token);
    else localStorage.removeItem('vl_token');
  },

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.token) h['Authorization'] = `Bearer ${this.token}`;
    return h;
  },

  async request(method, endpoint, body = null) {
    try {
      const options = { method, headers: this.headers() };
      if (body) options.body = JSON.stringify(body);
      const res = await fetch(`${API_BASE}${endpoint}`, options);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Request failed');
      return data;
    } catch (err) {
      throw err;
    }
  },

  get(endpoint) { return this.request('GET', endpoint); },
  post(endpoint, body) { return this.request('POST', endpoint, body); },
  put(endpoint, body) { return this.request('PUT', endpoint, body); },
  delete(endpoint) { return this.request('DELETE', endpoint); }
};

// Toast notification system
const toast = {
  container: null,

  init() {
    this.container = document.createElement('div');
    this.container.id = 'toast-container';
    document.body.appendChild(this.container);
  },

  show(message, type = 'info', duration = 4000) {
    if (!this.container) this.init();
    const icons = { success: '✅', danger: '❌', warning: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
    this.container.appendChild(el);
    setTimeout(() => {
      el.style.animation = 'toastOut 0.3s ease forwards';
      setTimeout(() => el.remove(), 300);
    }, duration);
  },

  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'danger'); },
  warning(msg) { this.show(msg, 'warning'); },
  info(msg) { this.show(msg, 'info'); }
};

// Utility functions
const utils = {
  formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  formatTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  },

  formatDateTime(dateStr) {
    if (!dateStr) return '—';
    return `${this.formatDate(dateStr)} ${this.formatTime(dateStr)}`;
  },

  timeAgo(dateStr) {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  },

  getInitials(name = '') {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  },

  statusBadge(status) {
    const labels = {
      pending: 'Pending', broadcasted: 'Broadcasted', accepted: 'Accepted',
      rejected: 'Rejected', in_progress: 'In Progress', completed: 'Completed',
      cancelled: 'Cancelled', expired: 'Expired'
    };
    return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
  },

  urgencyBadge(urgency) {
    const labels = { critical: '🔴 Critical', high: '🟠 High', medium: '🔵 Medium', low: '🟢 Low' };
    return `<span class="badge badge-${urgency}">${labels[urgency] || urgency}</span>`;
  },

  categoryLabel(cat) {
    const map = {
      raw_materials: 'Raw Materials', packaging: 'Packaging', equipment: 'Equipment',
      logistics: 'Logistics', food_supplies: 'Food Supplies', electronics: 'Electronics',
      chemicals: 'Chemicals', other: 'Other'
    };
    return map[cat] || cat;
  },

  escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  countdown(targetDate, onTick, onExpire) {
    const tick = () => {
      const diff = new Date(targetDate) - Date.now();
      if (diff <= 0) {
        onExpire && onExpire();
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      onTick && onTick(mins, secs);
      setTimeout(tick, 1000);
    };
    tick();
  },

  modal(html, onClose) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal">${html}</div>`;
    overlay.addEventListener('click', e => {
      if (e.target === overlay) { overlay.remove(); onClose && onClose(); }
    });
    document.body.appendChild(overlay);
    return {
      el: overlay,
      close() { overlay.remove(); onClose && onClose(); }
    };
  }
};

toast.init();
