import React from 'react';
import {
  FileText,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  Bike,
  Navigation,
  Home,
  XCircle
} from 'lucide-react';

const OrderTimeline = ({ currentStatus, orderType = 'delivery', timeline = [] }) => {
  const deliverySteps = [
    { title: 'Order Placed', icon: FileText, desc: 'Order received' },
    { title: 'Order Confirmed', icon: CheckCircle2, desc: 'Verified by branch' },
    { title: 'Preparing', aliases: ['Preparing Food'], icon: ChefHat, desc: 'Kitchen cooking' },
    { title: 'Out for Delivery', aliases: ['Ready for Delivery'], icon: Bike, desc: 'Rider on the way' },
    { title: 'Arriving', icon: Navigation, desc: 'Near your location' },
    { title: 'Delivered', icon: Home, desc: 'Delivered hot & fresh' }
  ];

  const pickupSteps = [
    { title: 'Order Placed', icon: FileText, desc: 'Order received' },
    { title: 'Order Confirmed', icon: CheckCircle2, desc: 'Verified by branch' },
    { title: 'Preparing', aliases: ['Preparing Food'], icon: ChefHat, desc: 'Kitchen cooking' },
    { title: 'Ready for Pickup', icon: PackageCheck, desc: 'Ready at counter' },
    { title: 'Picked Up', aliases: ['Delivered'], icon: Home, desc: 'Collected by you' }
  ];

  const steps = orderType === 'pickup' ? pickupSteps : deliverySteps;

  if (currentStatus === 'Cancelled' || currentStatus === 'Rejected') {
    return (
      <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/50 text-[#DC2626] flex items-center justify-center mx-auto mb-3">
          <XCircle className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-[#DC2626] font-heading">Order {currentStatus}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {timeline[timeline.length - 1]?.note || 'This order is closed. Contact support if you need help.'}
        </p>
      </div>
    );
  }

  const currentIdx = steps.findIndex(
    (s) => s.title === currentStatus || (s.aliases && s.aliases.includes(currentStatus))
  );
  const activeIndex = currentIdx === -1 ? 0 : currentIdx;

  return (
    <div className="py-4">
      <div className="relative">
        <div className="hidden md:block absolute top-6 left-8 right-8 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full z-0 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#DC2626] to-[#F59E0B] transition-all duration-700 rounded-full"
            style={{ width: `${(activeIndex / Math.max(1, steps.length - 1)) * 100}%` }}
          />
        </div>

        <div className={`grid grid-cols-1 ${orderType === 'pickup' ? 'md:grid-cols-5' : 'md:grid-cols-6'} gap-5 md:gap-2 relative z-10`}>
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx <= activeIndex;
            const isCurrent = idx === activeIndex;
            const match = timeline.find(
              (t) => t.status === step.title || (step.aliases && step.aliases.includes(t.status))
            );

            return (
              <div key={step.title} className="flex md:flex-col items-center gap-3 md:gap-2 text-left md:text-center">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all shrink-0 ${
                    isCurrent
                      ? 'bg-[#DC2626] text-white ring-4 ring-[#DC2626]/25 shadow-lg scale-110'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div>
                  <h4
                    className={`text-xs sm:text-sm font-bold leading-tight ${
                      isCurrent
                        ? 'text-[#DC2626] dark:text-[#F59E0B]'
                        : isCompleted
                        ? 'text-[#0F172A] dark:text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {step.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{step.desc}</p>
                  {match?.timestamp && (
                    <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                      {new Date(match.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default OrderTimeline;
