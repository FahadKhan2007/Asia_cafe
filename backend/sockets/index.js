const crypto = require('crypto');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Order = require('../models/Order');
const { getJwtSecret, isAdminRole, isStaffRole } = require('../middleware/authMiddleware');

const safeTimingEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const initSocket = (httpServer, allowedOrigins) => {
  const io = new Server(httpServer, {
    pingTimeout: 60000,
    pingInterval: 25000,
    cors: {
      origin: (origin, callback) => {
        const cleanOrigin = origin ? origin.trim().replace(/\/$/, '').toLowerCase() : '';
        if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || process.env.NODE_ENV !== 'production') {
          return callback(null, true);
        }
        return callback(new Error(`Socket origin ${origin} not allowed by CORS`));
      },
      methods: ['GET', 'POST', 'PUT'],
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.id).select(
          '_id role name isBlocked tokenVersion activeSessions passwordChangedAt'
        );
        const tokenValid =
          user &&
          !user.isBlocked &&
          (decoded.tv === undefined || Number(decoded.tv) === Number(user.tokenVersion || 0)) &&
          (!decoded.sid || !Array.isArray(user.activeSessions) || user.activeSessions.some((s) => s.sessionId === decoded.sid));
        if (tokenValid) {
          socket.user = user;
        }
      }
    } catch {
      // Anonymous sockets may only subscribe using a verified order trackingToken
    }
    next();
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user._id.toString()}`);
      if (isAdminRole(socket.user.role)) {
        socket.join('admin');
        socket.join('kitchen_staff');
      } else if (socket.user.role === 'kitchen_staff') {
        socket.join('kitchen_staff');
      } else if (socket.user.role === 'delivery_staff') {
        socket.join('delivery_staff');
      }
    }

    socket.on('track:join', async (payload, ack) => {
      try {
        const rawOrderNum = typeof payload === 'string' ? payload : payload?.orderNumber;
        const trackingToken = typeof payload === 'object' ? payload?.trackingToken : '';
        if (typeof rawOrderNum !== 'string' || !rawOrderNum.trim()) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Invalid order number' });
          return;
        }

        const num = rawOrderNum.trim().toUpperCase();
        const order = await Order.findOne({ orderNumber: num }).select('user trackingToken');
        if (!order) {
          socket.emit('track:denied', { orderNumber: num, message: 'Order not found' });
          if (typeof ack === 'function') ack({ ok: false, message: 'Order not found' });
          return;
        }

        const isStaff = Boolean(socket.user && isStaffRole(socket.user.role));
        const isOwner = Boolean(socket.user && order.user && order.user.toString() === socket.user._id.toString());
        const hasValidTrackingToken = Boolean(
          trackingToken && order.trackingToken && safeTimingEqual(trackingToken, order.trackingToken)
        );

        if (!isStaff && !isOwner && !hasValidTrackingToken) {
          socket.emit('track:denied', {
            orderNumber: num,
            message: 'Unauthorized tracking subscription: valid tracking token or owner session required'
          });
          if (typeof ack === 'function') ack({ ok: false, message: 'Unauthorized tracking subscription' });
          return;
        }

        socket.join(`order:${num}`);
        if (typeof ack === 'function') ack({ ok: true, room: `order:${num}` });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, message: 'Unable to authorize tracking room' });
      }
    });

    socket.on('track:leave', (payload) => {
      const rawOrderNum = typeof payload === 'string' ? payload : payload?.orderNumber;
      if (typeof rawOrderNum === 'string' && rawOrderNum.trim()) {
        socket.leave(`order:${rawOrderNum.trim().toUpperCase()}`);
      }
    });

    socket.on('table:join', (qrToken) => {
      if (typeof qrToken === 'string' && qrToken.trim()) {
        socket.join(`table:${qrToken.trim()}`);
      }
    });

    socket.on('table:leave', (qrToken) => {
      if (typeof qrToken === 'string' && qrToken.trim()) {
        socket.leave(`table:${qrToken.trim()}`);
      }
    });

    socket.on('delivery:gps-update', (payload) => {
      if (!socket.user) return;
      const allowed = ['delivery_staff', 'manager', 'restaurant_admin', 'super_admin', 'admin'].includes(
        socket.user.role
      );
      if (!allowed || !payload?.orderNumber) return;
      const lat = Number(payload.lat);
      const lng = Number(payload.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

      const room = `order:${String(payload.orderNumber).trim().toUpperCase()}`;
      const evt = {
        orderNumber: String(payload.orderNumber).trim().toUpperCase(),
        lat,
        lng,
        updatedAt: new Date().toISOString()
      };
      io.to(room).emit('delivery:location', evt);
      io.to('admin').emit('delivery:location', evt);
    });
  });

  return io;
};

module.exports = initSocket;
