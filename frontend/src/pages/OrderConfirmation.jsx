import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { CheckCircle2, Printer, Truck, ArrowRight } from 'lucide-react';
import API from '../api/api';
import { formatPKR } from '../utils/currency';

const OrderConfirmation = () => {
  const { orderNumber } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);

  useEffect(() => {
    if (!order && orderNumber) {
      API.get(`/orders/track/${orderNumber}`)
        .then((res) => setOrder(res.data?.order || null))
        .catch(() => { })
        .finally(() => setLoading(false));
    }
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#DC2626] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-8 text-center space-y-4 shadow-md">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white">
            Thank You! Order Confirmed
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Order Number: <strong className="text-[#DC2626] text-base">{order?.orderNumber || orderNumber}</strong>
          </p>

          {order && (
            <div className="text-left bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 mt-4">
              <div className="flex justify-between text-xs font-bold border-b border-slate-200 dark:border-slate-700 pb-2">
                <span>Fulfillment: {order.orderType === 'pickup' ? 'Self Pickup' : 'Delivery'}</span>
                <span>Estimated: {order.estimatedDeliveryTime || '30-40 mins'}</span>
              </div>
              {order.orderItems?.map((i, idx) => (
                <div key={idx} className="flex justify-between text-xs">
                  <span>
                    {i.quantity}x {i.name} ({i.size})
                  </span>
                  {i.itemTotal !== undefined && <span className="font-bold">{formatPKR(i.itemTotal)}</span>}
                </div>
              ))}
              {order.totalPrice !== undefined && (
                <div className="flex justify-between text-base font-black pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span>Total</span>
                  <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(order.totalPrice)}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4 no-print">
            <Link
              to={`/track-order/${order?.orderNumber || orderNumber}`}
              className="bg-[#DC2626] hover:bg-[#B91C1C] text-white px-6 py-3 rounded-xl font-bold text-xs inline-flex items-center gap-2"
            >
              <Truck className="w-4 h-4" /> Track Live Order
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-5 py-3 rounded-xl font-bold text-xs inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" /> Print Receipt
            </button>
            <Link to="/menu" className="text-xs font-bold text-[#DC2626] inline-flex items-center gap-1 px-3 py-2">
              Order More <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderConfirmation;
