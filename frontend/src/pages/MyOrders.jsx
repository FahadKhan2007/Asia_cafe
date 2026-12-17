import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PackageCheck, RotateCcw, Eye, Truck, ShoppingBag } from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    API.get('/orders/myorders')
      .then((res) => setOrders(res.data?.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = (order) => {
    order.orderItems.forEach((item) => {
      addToCart(
        {
          _id: item.product?._id || item.product,
          name: item.name,
          image: item.image,
          price: item.price
        },
        item.quantity,
        {
          size: item.size || 'Regular',
          drinkChoice: item.drinkChoice || '',
          spiceChoice: item.spiceChoice || '',
          addOns: item.addOns || [],
          removedIngredients: item.removedIngredients || []
        }
      );
    });
    toast.success(`Items from #${order.orderNumber} added to cart!`);
    navigate('/cart');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-5xl mx-auto px-4 space-y-6">
        <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white flex items-center gap-2.5">
          <PackageCheck className="w-7 h-7 text-[#DC2626]" /> My Orders
        </h1>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-12 text-center space-y-4">
            <ShoppingBag className="w-12 h-12 text-slate-400 mx-auto" />
            <h2 className="font-bold text-xl">No orders placed yet</h2>
            <Link to="/menu" className="inline-block bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-xs">
              Order Your First Meal
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order._id}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-sm text-[#DC2626]">{order.orderNumber}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-[#F59E0B]">
                      {order.orderStatus}
                    </span>
                    <span className="text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {order.orderItems?.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </p>
                  <p className="font-black text-base text-[#0F172A] dark:text-white">
                    {formatPKR(order.totalPrice)} • <span className="text-xs font-normal text-slate-500">{order.paymentMethod}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/track-order/${order.orderNumber}`}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Truck className="w-3.5 h-3.5 text-[#DC2626]" /> Track
                  </Link>
                  <Link
                    to={`/orders/${order._id}`}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> Receipt
                  </Link>
                  <button
                    onClick={() => handleReorder(order)}
                    className="px-3.5 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reorder
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrders;
