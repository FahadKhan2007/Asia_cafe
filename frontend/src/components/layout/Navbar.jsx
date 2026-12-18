import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu as MenuIcon,
  X,
  ShoppingBag,
  Heart,
  User,
  Search,
  ChevronDown,
  LogIn,
  LogOut,
  PackageCheck,
  ShieldAlert,
  Utensils,
  Sun,
  Moon,
  Bell,
  ChefHat,
  Bike,
  CalendarClock,
  Tag,
  Languages
} from 'lucide-react';
import API from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatPKR } from '../../utils/currency';

const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [megaCategories, setMegaCategories] = useState([]);
  const [megaLoading, setMegaLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const notifRef = useRef(null);
  const userRef = useRef(null);
  const megaRef = useRef(null);

  const { user, logout, isAdmin, isKitchenStaff, isDeliveryStaff } = useAuth();
  const { totalCartCount, subtotal, setCartDrawerOpen } = useCart();
  const { totalFavoritesCount } = useWishlist();
  const { isDark, toggleTheme } = useTheme();
  const { notifications, unreadCount, markNotificationRead, markAllRead } = useSocket();
  const { lang, toggleLanguage, t } = useLanguage();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
    setMegaMenuOpen(false);
  }, [location.pathname]);

  const fetchMegaCategories = () => {
    setMegaLoading(true);
    API.get('/categories?activeOnly=true')
      .then((res) => setMegaCategories(res.data?.categories || []))
      .catch(() => {})
      .finally(() => setMegaLoading(false));
  };

  useEffect(() => {
    fetchMegaCategories();
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 15);
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserDropdownOpen(false);
      if (megaRef.current && !megaRef.current.contains(e.target)) setMegaMenuOpen(false);
    };
    window.addEventListener('scroll', handleScroll);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/menu?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setSearchOpen(false);
    }
  };

  const navLinks = [
    { name: t('home'), path: '/' },
    { name: t('menu'), path: '/menu', hasMega: true },
    { name: t('categories'), path: '/categories' },
    { name: t('deals'), path: '/offers' },
    { name: t('mealBuilder'), path: '/meal-builder' },
    { name: t('reservations'), path: '/reservations' },
    { name: t('trackOrder'), path: '/track-order' },
    { name: t('about'), path: '/about' },
    { name: t('contact'), path: '/contact' }
  ];

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 no-print ${
        scrolled
          ? 'bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl shadow-lg border-b border-slate-200 dark:border-slate-800 py-2.5'
          : 'bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 py-3.5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#F59E0B] p-0.5 shadow-md shadow-[#DC2626]/20 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-white dark:bg-[#0F172A] rounded-[10px] flex items-center justify-center">
                <Utensils className="w-5 h-5 text-[#DC2626]" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="font-heading font-black text-xl sm:text-2xl tracking-tight text-[#0F172A] dark:text-white leading-none">
                ASIA <span className="text-[#DC2626]">CAFE</span>
              </span>
              <span className="text-[9px] font-bold tracking-[0.18em] text-[#F59E0B] uppercase mt-0.5">
                Delivered Fresh
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-slate-100 dark:bg-[#1E293B] px-1.5 xl:px-2 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 relative" ref={megaRef}>
            {navLinks.map((link) =>
              link.hasMega ? (
                <div
                  key={link.path}
                  className="relative flex items-center"
                  onMouseEnter={() => {
                    setMegaMenuOpen(true);
                    if (megaCategories.length === 0) fetchMegaCategories();
                  }}
                  onMouseLeave={() => setMegaMenuOpen(false)}
                >
                  <NavLink
                    to={link.path}
                    className={({ isActive }) =>
                      `pl-2.5 xl:pl-3.5 pr-1.5 py-1.5 rounded-l-full text-[11px] xl:text-xs font-bold whitespace-nowrap transition-all inline-flex items-center ${
                        isActive
                          ? 'bg-[#DC2626] text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:text-[#DC2626] dark:hover:text-[#F59E0B]'
                      }`
                    }
                  >
                    {link.name}
                  </NavLink>
                  <button
                    type="button"
                    aria-label="Toggle Menu Categories Dropdown"
                    aria-expanded={megaMenuOpen}
                    onClick={() => {
                      const next = !megaMenuOpen;
                      setMegaMenuOpen(next);
                      if (next && megaCategories.length === 0) fetchMegaCategories();
                    }}
                    className={`pr-2 pl-1 py-1.5 rounded-r-full text-xs font-bold transition-all ${
                      location.pathname === '/menu'
                        ? 'bg-[#DC2626] text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:text-[#DC2626] dark:hover:text-[#F59E0B]'
                    }`}
                  >
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {megaMenuOpen && (
                    <div className="absolute left-0 top-full pt-2 w-[560px] z-50">
                      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2">
                          <span className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                            Menu Categories ({megaCategories.length})
                          </span>
                          <Link
                            to="/menu"
                            onClick={() => setMegaMenuOpen(false)}
                            className="text-xs font-bold text-[#DC2626] dark:text-[#F59E0B] hover:underline"
                          >
                            All 160 Dishes →
                          </Link>
                        </div>

                        {megaLoading ? (
                          <div className="grid grid-cols-4 gap-2">
                            {Array.from({ length: 8 }).map((_, i) => (
                              <div key={i} className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                            ))}
                          </div>
                        ) : megaCategories.length === 0 ? (
                          <div className="text-center py-4 space-y-2">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Categories could not be loaded yet.
                            </p>
                            <button
                              type="button"
                              onClick={fetchMegaCategories}
                              className="bg-[#DC2626] text-white px-4 py-1.5 rounded-lg text-xs font-bold"
                            >
                              Retry Loading Categories
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-2">
                            {megaCategories.map((cat) => (
                              <Link
                                key={cat._id}
                                to={`/menu?category=${cat.slug}`}
                                onClick={() => setMegaMenuOpen(false)}
                                className="flex items-center gap-2 p-2 rounded-xl hover:bg-red-50 dark:hover:bg-slate-800 transition-colors"
                              >
                                <img
                                  src={cat.image}
                                  alt={cat.name}
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                                  }}
                                  className="w-7 h-7 rounded-lg object-cover shrink-0 bg-slate-100 dark:bg-slate-900"
                                />
                                <span className="text-[11px] font-bold text-[#0F172A] dark:text-white line-clamp-1">
                                  {cat.name}
                                </span>
                              </Link>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                          <Link
                            to="/meal-builder"
                            onClick={() => setMegaMenuOpen(false)}
                            className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#DC2626]"
                          >
                            Build Custom Combo (Save 15%)
                          </Link>
                          <Link
                            to="/categories"
                            onClick={() => setMegaMenuOpen(false)}
                            className="text-xs font-black text-[#DC2626] dark:text-[#F59E0B] hover:underline"
                          >
                            View All Categories →
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={({ isActive }) =>
                    `px-2 xl:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-bold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-[#DC2626] text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:text-[#DC2626] dark:hover:text-[#F59E0B]'
                    }`
                  }
                >
                  {link.name}
                </NavLink>
              )
            )}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Search toggle */}
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search menu"
              className="p-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* English / Urdu Toggle */}
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Toggle Language"
              title="Switch English / اردو"
              className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-[11px] font-black inline-flex items-center gap-1"
            >
              <Languages className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{lang === 'ur' ? 'EN' : 'اردو'}</span>
            </button>

            {/* Light / Dark Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark mode"
              className="p-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-[#F59E0B] hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Wishlist */}
            <Link
              to="/favorites"
              aria-label="Favorites"
              className="relative p-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:text-[#DC2626] transition-colors hidden sm:flex"
            >
              <Heart className="w-4 h-4" />
              {totalFavoritesCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#DC2626] text-white text-[10px] font-black rounded-full flex items-center justify-center">
                  {totalFavoritesCount}
                </span>
              )}
            </Link>

            {/* Live Notifications */}
            {user && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:text-[#F59E0B] transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#F59E0B] text-[#0F172A] text-[10px] font-black rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                      <span className="font-bold text-sm text-[#0F172A] dark:text-white">
                        Notifications ({unreadCount})
                      </span>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="text-xs font-semibold text-[#DC2626] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n._id}
                            onClick={() => {
                              markNotificationRead(n._id);
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                              !n.isRead ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                            }`}
                          >
                            <p className="text-xs font-bold text-[#0F172A] dark:text-white">{n.title}</p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Cart Drawer Trigger */}
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Open Cart Drawer"
              className="flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white px-3.5 py-2 rounded-xl font-bold text-xs shadow-md shadow-[#DC2626]/25 transition-all active:scale-95"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{subtotal > 0 ? formatPKR(subtotal) : 'Cart'}</span>
              <span className="bg-[#F59E0B] text-[#0F172A] font-black px-1.5 py-0.5 rounded-md text-[10px]">
                {totalCartCount}
              </span>
            </button>

            {/* User Auth Dropdown / Login */}
            {user ? (
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((v) => !v)}
                  className="flex items-center gap-2 bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#0F172A] dark:text-white hover:border-[#DC2626] transition-colors"
                >
                  <div className="w-6 h-6 rounded-lg bg-[#DC2626] text-white flex items-center justify-center font-black text-[11px]">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="hidden md:inline max-w-[90px] truncate">{user.name?.split(' ')[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-700">
                      <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                      <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-[#D97706] dark:text-[#F59E0B]">
                        {user.loyaltyPoints || 0} Loyalty Pts
                      </span>
                    </div>

                    <Link
                      to="/my-account"
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <User className="w-4 h-4 text-[#F59E0B]" /> My Account & Loyalty
                    </Link>
                    <Link
                      to="/my-orders"
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <PackageCheck className="w-4 h-4 text-[#DC2626]" /> My Orders
                    </Link>
                    <Link
                      to="/reservations"
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <CalendarClock className="w-4 h-4 text-sky-500" /> Table Reservations
                    </Link>

                    {(isAdmin || isKitchenStaff || isDeliveryStaff || user?.role === 'waiter') && (
                      <div className="my-1 border-t border-slate-100 dark:border-slate-700 pt-1">
                        {isAdmin && (
                          <>
                            <Link
                              to="/admin"
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <ShieldAlert className="w-4 h-4" /> Admin Dashboard
                            </Link>
                            <Link
                              to="/pos"
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <Tag className="w-4 h-4 text-[#DC2626]" /> POS Register
                            </Link>
                          </>
                        )}
                        {(isAdmin || user?.role === 'waiter') && (
                          <Link
                            to="/waiter"
                            className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Utensils className="w-4 h-4 text-[#F59E0B]" /> Waiter Portal
                          </Link>
                        )}
                        {isKitchenStaff && (
                          <Link
                            to="/kitchen"
                            className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-[#D97706] dark:text-[#F59E0B] hover:bg-amber-50 dark:hover:bg-amber-950/30"
                          >
                            <ChefHat className="w-4 h-4" /> Kitchen Display (KDS)
                          </Link>
                        )}
                        {isDeliveryStaff && (
                          <Link
                            to="/delivery"
                            className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          >
                            <Bike className="w-4 h-4" /> Rider Delivery Portal
                          </Link>
                        )}
                      </div>
                    )}

                    <div className="border-t border-slate-100 dark:border-slate-700 mt-1 pt-1">
                      <button
                        onClick={() => {
                          logout();
                          navigate('/');
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-[#0F172A] hover:bg-[#DC2626] dark:bg-white dark:hover:bg-[#F59E0B] text-white dark:text-[#0F172A] px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-[#0F172A] dark:text-white"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Search Dropdown Bar */}
        {searchOpen && (
          <form onSubmit={handleSearchSubmit} className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search burgers, pizzas, biryani, zinger, shakes..."
              className="flex-1 bg-slate-100 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              className="bg-[#DC2626] hover:bg-[#B91C1C] text-white px-5 py-2.5 rounded-xl font-bold text-xs"
            >
              Search
            </button>
          </form>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1.5 pb-2">
            {navLinks.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                className={({ isActive }) =>
                  `px-4 py-2.5 rounded-xl text-sm font-bold ${
                    isActive
                      ? 'bg-[#DC2626] text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`
                }
              >
                {link.name}
              </NavLink>
            ))}
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/kiosk"
                className="flex-1 text-center py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-bold text-[#D97706] dark:text-[#F59E0B]"
              >
                Touch Kiosk
              </Link>
              <Link
                to="/favorites"
                className="flex-1 text-center py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-xs font-bold text-slate-700 dark:text-white"
              >
                Favorites ({totalFavoritesCount})
              </Link>
              {user ? (
                <Link
                  to="/my-account"
                  className="flex-1 text-center py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] text-xs font-bold"
                >
                  My Account
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="flex-1 text-center py-2.5 rounded-xl bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] text-xs font-bold"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
