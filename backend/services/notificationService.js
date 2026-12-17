const Notification = require('../models/Notification');
const sendEmail = require('../utils/sendEmail');
const { formatPKR } = require('../utils/money');

const createNotification = async ({
  user = null,
  roleTarget = 'customer',
  type = 'order',
  title,
  message,
  orderId = null,
  link = '',
  io = null
}) => {
  const notif = await Notification.create({
    user,
    roleTarget,
    type,
    title,
    message,
    orderId,
    link
  });

  if (io) {
    if (user) {
      io.to(`user:${user.toString()}`).emit('notification:new', notif);
    }
    if (roleTarget && roleTarget !== 'customer') {
      io.to(roleTarget).emit('notification:new', notif);
    }
  }

  return notif;
};

const notifyOrderPlaced = async (order, io = null) => {
  const title = `Order ${order.orderNumber} Placed`;
  const message = `Your order of ${formatPKR(order.totalPrice)} has been received by ASIA CAFE kitchen.`;

  if (order.user) {
    await createNotification({
      user: order.user,
      roleTarget: 'customer',
      type: 'order',
      title,
      message,
      orderId: order._id,
      link: `/order-tracking?order=${order.orderNumber}`,
      io
    });
  }

  await createNotification({
    roleTarget: 'admin',
    type: 'order',
    title: `New Order ${order.orderNumber}`,
    message: `${order.customerInfo.name} placed a ${order.orderType} order (${formatPKR(order.totalPrice)}).`,
    orderId: order._id,
    link: `/admin/orders?search=${order.orderNumber}`,
    io
  });

  await createNotification({
    roleTarget: 'kitchen_staff',
    type: 'order',
    title: `Incoming Ticket ${order.orderNumber}`,
    message: `${order.orderItems.length} item(s) • ${order.orderType.toUpperCase()}`,
    orderId: order._id,
    link: '/kitchen',
    io
  });

  try {
    await sendEmail({
      email: order.customerInfo.email,
      subject: `ASIA CAFE - Order Confirmation #${order.orderNumber}`,
      message: `Thank you ${order.customerInfo.name}! Your order #${order.orderNumber} (${formatPKR(order.totalPrice)}) has been received.`
    });
  } catch (err) {
    console.error('Order confirmation email notice:', err.message);
  }
};

const notifyOrderStatusChanged = async (order, newStatus, io = null) => {
  const title = `Order ${order.orderNumber}: ${newStatus}`;
  const message = `Your order status is now "${newStatus}".`;

  if (order.user) {
    await createNotification({
      user: order.user,
      roleTarget: 'customer',
      type: 'order',
      title,
      message,
      orderId: order._id,
      link: `/order-tracking?order=${order.orderNumber}`,
      io
    });
  }

  try {
    await sendEmail({
      email: order.customerInfo.email,
      subject: `ASIA CAFE - ${title}`,
      message: `Hello ${order.customerInfo.name},\n\n${message}\n\nTrack your order live on ASIA CAFE.`
    });
  } catch (err) {
    console.error('Order status email notice:', err.message);
  }
};

module.exports = {
  createNotification,
  notifyOrderPlaced,
  notifyOrderStatusChanged
};
