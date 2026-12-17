import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  RotateCcw,
  XCircle,
  MapPin,
  Store,
  CreditCard
} from 'lucide-react';
import API from '../api/api';
import OrderTimeline from '../components/ui/OrderTimeline';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const OrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { toast } = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchOrder = async () => {
    try {
      const { data } = await API.get(`/orders/${id}`);
      setOrder(data.order);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load order details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [id]);

  const handleReorder = () => {
    if (!order?.orderItems) return;
    order.orderItems.forEach((item) => {
      addToCart(
        {
          _id: item.product?._id || item.product,
          name: item.name,
          image: item.image,
          price: item.price,
          slug: item.product?.slug || ''
        },
        item.quantity,
        {
          size: item.size || 'Regular',
          drinkChoice: item.drinkChoice || '',
          spiceChoice: item.spiceChoice || '',
          addOns: item.addOns || [],
          removedIngredients: item.removedIngredients || [],
          specialInstructions: item.specialInstructions || ''
        }
      );
    });
    toast.success('Order items restored to your cart!');
    navigate('/cart');
  };

  const handleCancelOrder = async () => {
    const reason = window.prompt('Reason for cancelling this order (optional):') || 'Cancelled by customer';
    setCancelling(true);
    try {
      const { data } = await API.put(`/orders/${order._id}/cancel`, { reason });
      setOrder(data.order);
      toast.info('Your order has been cancelled.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Order can no longer be cancelled.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#DC2626] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="font-bold text-[#DC2626]">{error || 'Order not found'}</p>
        <Link to="/my-orders" className="inline-block bg-[#DC2626] text-white px-5 py-2.5 rounded-xl text-xs font-bold">
          Back to My Orders
        </Link>
      </div>
    );
  }

  const canCancel = ['Order Placed', 'Order Confirmed'].includes(order.orderStatus);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-12">
      <div className="max-w-4xl mx-auto px-4 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <Link to="/my-orders" className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            <ArrowLeft className="w-4 h-4" /> Back to My Orders
          </Link>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Invoice
            </button>
            <button
              onClick={handleReorder}
              className="px-4 py-2 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-black inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Reorder
            </button>
            {canCancel && (
              <button
                disabled={cancelling}
                onClick={handleCancelOrder}
                className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <XCircle className="w-4 h-4" /> {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </button>
            )}
          </div>
        </div>

        {/* Printable Invoice Card */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
          <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-200 dark:border-slate-700 pb-5">
            <div>
              <span className="font-heading font-black text-2xl">
                ASIA <span className="text-[#DC2626]">CAFE</span> Invoice
              </span>
              <p className="text-xs text-slate-500 mt-1">
                Order #{order.orderNumber} • Placed {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block bg-[#DC2626] text-white text-xs font-black px-3 py-1 rounded-full">
                {order.orderStatus}
              </span>
              <p className="text-xs text-slate-500 mt-1">
                Payment: {order.paymentMethod} ({order.isPaid ? 'PAID' : 'PENDING'})
              </p>
            </div>
          </div>

          <OrderTimeline
            currentStatus={order.orderStatus}
            orderType={order.orderType || 'delivery'}
            timeline={order.statusTimeline || []}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="space-y-1">
              <p className="font-black uppercase text-slate-500 flex items-center gap-1">
                {order.orderType === 'pickup' ? <Store className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                {order.orderType === 'pickup' ? 'Pickup Details' : 'Delivery Address'}
              </p>
              <p className="font-bold">{order.customerInfo?.name}</p>
              <p>{order.customerInfo?.phone} • {order.customerInfo?.email}</p>
              {order.orderType === 'pickup' ? (
                <p>Pickup Time: {order.pickupTime || 'ASAP'}</p>
              ) : (
                <p>
                  {order.shippingAddress?.address}, {order.shippingAddress?.area} {order.shippingAddress?.city}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <p className="font-black uppercase text-slate-500 flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5" /> Billing Summary (PKR)
              </p>
              <div className="flex justify-between"><span>Items Price</span><span>{formatPKR(order.itemsPrice)}</span></div>
              {order.discountPrice > 0 && (
                <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatPKR(order.discountPrice)}</span></div>
              )}
              <div className="flex justify-between"><span>Tax (GST)</span><span>{formatPKR(order.taxPrice)}</span></div>
              <div className="flex justify-between"><span>Delivery</span><span>{order.shippingPrice === 0 ? 'FREE' : formatPKR(order.shippingPrice)}</span></div>
              <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-200 dark:border-slate-700">
                <span>Grand Total</span>
                <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(order.totalPrice)}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-sm">Items Ordered</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {order.orderItems?.map((item, idx) => (
                <div key={idx} className="py-3 flex justify-between items-center text-xs">
                  <div>
                    <p className="font-bold text-sm">
                      {item.quantity}x {item.name}
                    </p>
                    <p className="text-slate-500">
                      {item.size}
                      {item.spiceChoice ? ` • ${item.spiceChoice}` : ''}
                      {item.drinkChoice ? ` • ${item.drinkChoice}` : ''}
                    </p>
                  </div>
                  <span className="font-black text-sm">{formatPKR(item.itemTotal)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
