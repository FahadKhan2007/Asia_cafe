import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Layers,
  ShoppingBag,
  Users,
  TicketPercent,
  Star,
  Boxes,
  UserCog,
  Truck,
  CalendarClock,
  FileBarChart2,
  BellRing,
  Settings,
  LogOut,
  Menu,
  X,
  Flame,
  ExternalLink,
  ChefHat,
  Sun,
  Moon,
  ShieldCheck,
  Calculator,
  Sparkles,
  Building2,
  ClipboardCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/admin', icon: LayoutDashboard, exact: true },
    { name: 'Products', path: '/admin/products', icon: UtensilsCrossed },
    { name: 'Categories', path: '/admin/categories', icon: Layers },
    { name: 'Orders', path: '/admin/orders', icon: ShoppingBag },
    { name: 'Operations & QR', path: '/admin/operations', icon: ClipboardCheck },
    { name: 'Customers', path: '/admin/customers', icon: Users },
    { name: 'Coupons', path: '/admin/coupons', icon: TicketPercent },
    { name: 'Reviews', path: '/admin/reviews', icon: Star },
    { name: 'Inventory', path: '/admin/inventory', icon: Boxes },
    { name: 'Staff & Roles', path: '/admin/staff', icon: UserCog },
    { name: 'HR & Payroll', path: '/admin/hr', icon: Users },
    { name: 'Delivery & Zones', path: '/admin/delivery', icon: Truck },
    { name: 'Reservations', path: '/admin/reservations', icon: CalendarClock },
    { name: 'Reports & Profit', path: '/admin/reports', icon: FileBarChart2 },
    { name: 'CRM & Campaigns', path: '/admin/crm', icon: Sparkles },
    { name: 'Branches & Franchise', path: '/admin/branches', icon: Building2 },
    { name: 'Notifications', path: '/admin/notifications', icon: BellRing },
    { name: 'Security, 2FA & Tenants', path: '/admin/security', icon: ShieldCheck },
    { name: 'Settings', path: '/admin/settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="bg-white dark:bg-[#1E293B] border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 no-print">
        <div className="px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#F59E0B] flex items-center justify-center text-white">
                <Flame className="w-4 h-4" />
              </div>
              <span className="font-heading font-black text-lg">
                ASIA <span className="text-[#DC2626]">CAFE</span>
                <span className="ml-2 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#0F172A]">
                  Admin
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-[#F59E0B]"
              title="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/kiosk"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              Touch Kiosk
            </Link>
            <Link
              to="/pos"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-red-100 dark:bg-red-950/50 text-[#DC2626]"
            >
              <Calculator className="w-4 h-4" /> POS Register
            </Link>
            <Link
              to="/kitchen"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-[#F59E0B]"
            >
              <ChefHat className="w-4 h-4" /> Kitchen KDS
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626]"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Storefront
            </Link>
            <div className="hidden md:flex items-center gap-2 border-l border-slate-200 dark:border-slate-700 pl-3">
              <span className="text-xs font-bold">{user?.name}</span>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#DC2626]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-20 w-64 bg-white dark:bg-[#1E293B] border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-200 ease-in-out no-print ${
            sidebarOpen ? 'translate-x-0 pt-16 lg:pt-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <nav className="p-3 space-y-1 overflow-y-auto h-full">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#DC2626] text-white shadow-md shadow-[#DC2626]/20'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`
                }
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
