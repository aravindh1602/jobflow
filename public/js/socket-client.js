// Connects to the Socket.io server and exposes a small pub/sub for dashboard.js
const socket = io({ transports: ['websocket', 'polling'] });

const SocketBus = {
  listeners: {},
  on(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  },
  emit(event, payload) {
    (this.listeners[event] || []).forEach((fn) => fn(payload));
  },
};

socket.on('connect', () => {
  const el = document.getElementById('socket-indicator');
  if (el) { el.textContent = '● live'; el.classList.add('connected'); }
});

socket.on('disconnect', () => {
  const el = document.getElementById('socket-indicator');
  if (el) { el.textContent = '● offline'; el.classList.remove('connected'); }
});

['job:created', 'scheduler:promoted', 'scheduler:reclaimed'].forEach((event) => {
  socket.on(event, (payload) => SocketBus.emit(event, payload));
});
