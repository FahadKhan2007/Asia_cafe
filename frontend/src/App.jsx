import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { SocketProvider } from './context/SocketContext';
import { LanguageProvider } from './context/LanguageContext';
import CartDrawer from './components/ui/CartDrawer';
import FoodComparisonModal from './components/ui/FoodComparisonModal';

import AnnouncementBar from './components/layout/AnnouncementBar';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ScrollToTop from './components/layout/ScrollToTop';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminRoute from './components/layout/AdminRoute';
import StaffRoute from './components/layout/StaffRoute';
import AdminLayout from './components/layout/AdminLayout';

// Customer Pages
import Home from './pages/Home';
import Menu from './pages/Menu';
import Categories from './pages/Categories';
import FoodDetails from './pages/FoodDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderConfirmation from './pages/OrderConfirmation';
import OrderTracking from './pages/OrderTracking';
import OrderDetail from './pages/OrderDetail';
import MealBuilder from './pages/MealBuilder';
import Reservations from './pages/Reservations';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import MyAccount from './pages/MyAccount';
import MyOrders from './pages/MyOrders';
import Offers from './pages/Offers';
import Favorites from './pages/Favorites';
import AboutUs from './pages/AboutUs';
import ContactUs from './pages/ContactUs';
import DeliveryPolicy from './pages/DeliveryPolicy';
import FAQ from './pages/FAQ';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsAndConditions from './pages/TermsAndConditions';
import RefundPolicy from './pages/RefundPolicy';

// Kitchen, POS & Delivery Interfaces
import KitchenKDS from './pages/kitchen/KitchenKDS';
import DeliveryPortal from './pages/delivery/DeliveryPortal';
import PosTerminal from './pages/pos/PosTerminal';

// All 14 Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminProducts from './pages/admin/AdminProducts';
import AdminCategories from './pages/admin/AdminCategories';
import AdminOrders from './pages/admin/AdminOrders';
import AdminCustomers from './pages/admin/AdminCustomers';
import AdminCoupons from './pages/admin/AdminCoupons';
import AdminReviews from './pages/admin/AdminReviews';
import AdminInventory from './pages/admin/AdminInventory';
import AdminStaff from './pages/admin/AdminStaff';
import AdminDelivery from './pages/admin/AdminDelivery';
import AdminReservations from './pages/admin/AdminReservations';
import AdminReports from './pages/admin/AdminReports';
import AdminNotifications from './pages/admin/AdminNotifications';
import AdminSecurity from './pages/admin/AdminSecurity';
import AdminSettings from './pages/admin/AdminSettings';
import AdminCrm from './pages/admin/AdminCrm';
import AdminHr from './pages/admin/AdminHr';
import AdminBranches from './pages/admin/AdminBranches';
import AdminOperations from './pages/admin/AdminOperations';
import QrTableMenu from './pages/QrTableMenu';
import Kiosk from './pages/Kiosk';
import WaiterPortal from './pages/waiter/WaiterPortal';

const StorefrontLayout = ({ children }) => (
  <div className="flex flex-col min-h-screen bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white transition-colors duration-200">
    <AnnouncementBar />
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
);

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <SocketProvider>
                  <Router>
                    <ScrollToTop />
                    <CartDrawer />
                    <FoodComparisonModal />
                    <Routes>
                    {/* Customer Storefront Routes */}
                    <Route path="/" element={<StorefrontLayout><Home /></StorefrontLayout>} />
                    <Route path="/menu" element={<StorefrontLayout><Menu /></StorefrontLayout>} />
                    <Route path="/categories" element={<StorefrontLayout><Categories /></StorefrontLayout>} />
                    <Route path="/qr/:qrToken" element={<StorefrontLayout><QrTableMenu /></StorefrontLayout>} />
                    <Route path="/kiosk" element={<Kiosk />} />
                    <Route path="/food/:slug" element={<StorefrontLayout><FoodDetails /></StorefrontLayout>} />
                    <Route path="/cart" element={<StorefrontLayout><Cart /></StorefrontLayout>} />
                    <Route path="/checkout" element={<StorefrontLayout><Checkout /></StorefrontLayout>} />
                    <Route path="/order-confirmation/:orderNumber" element={<StorefrontLayout><OrderConfirmation /></StorefrontLayout>} />
                    <Route path="/track-order" element={<StorefrontLayout><OrderTracking /></StorefrontLayout>} />
                    <Route path="/track-order/:orderNumber" element={<StorefrontLayout><OrderTracking /></StorefrontLayout>} />
                    <Route path="/reservations" element={<StorefrontLayout><Reservations /></StorefrontLayout>} />
                    <Route path="/offers" element={<StorefrontLayout><Offers /></StorefrontLayout>} />
                    <Route path="/meal-builder" element={<StorefrontLayout><MealBuilder /></StorefrontLayout>} />
                    <Route path="/favorites" element={<StorefrontLayout><Favorites /></StorefrontLayout>} />
                    <Route path="/about" element={<StorefrontLayout><AboutUs /></StorefrontLayout>} />
                    <Route path="/contact" element={<StorefrontLayout><ContactUs /></StorefrontLayout>} />
                    <Route path="/delivery-policy" element={<StorefrontLayout><DeliveryPolicy /></StorefrontLayout>} />
                    <Route path="/faq" element={<StorefrontLayout><FAQ /></StorefrontLayout>} />
                    <Route path="/privacy-policy" element={<StorefrontLayout><PrivacyPolicy /></StorefrontLayout>} />
                    <Route path="/terms-and-conditions" element={<StorefrontLayout><TermsAndConditions /></StorefrontLayout>} />
                    <Route path="/refund-policy" element={<StorefrontLayout><RefundPolicy /></StorefrontLayout>} />

                    {/* Auth */}
                    <Route path="/login" element={<StorefrontLayout><Login /></StorefrontLayout>} />
                    <Route path="/register" element={<StorefrontLayout><Register /></StorefrontLayout>} />
                    <Route path="/forgot-password" element={<StorefrontLayout><ForgotPassword /></StorefrontLayout>} />
                    <Route path="/reset-password/:token" element={<StorefrontLayout><ResetPassword /></StorefrontLayout>} />

                    {/* Protected Customer Account & Orders */}
                    <Route path="/account" element={<ProtectedRoute><StorefrontLayout><MyAccount /></StorefrontLayout></ProtectedRoute>} />
                    <Route path="/my-account" element={<ProtectedRoute><StorefrontLayout><MyAccount /></StorefrontLayout></ProtectedRoute>} />
                    <Route path="/my-orders" element={<ProtectedRoute><StorefrontLayout><MyOrders /></StorefrontLayout></ProtectedRoute>} />
                    <Route path="/orders/:id" element={<ProtectedRoute><StorefrontLayout><OrderDetail /></StorefrontLayout></ProtectedRoute>} />

                    {/* Kitchen Display Dashboard (KDS), POS Terminal & Delivery Rider Portal */}
                    <Route path="/kitchen" element={<StaffRoute allowedRoles={['kitchen_staff']}><KitchenKDS /></StaffRoute>} />
                    <Route path="/waiter" element={<StaffRoute allowedRoles={['waiter', 'manager', 'restaurant_admin', 'super_admin', 'admin']}><WaiterPortal /></StaffRoute>} />
                    <Route path="/pos" element={<StaffRoute allowedRoles={['manager', 'restaurant_admin', 'super_admin', 'admin']}><PosTerminal /></StaffRoute>} />
                    <Route path="/delivery" element={<StaffRoute allowedRoles={['delivery_staff']}><DeliveryPortal /></StaffRoute>} />

                    {/* All 14 Restaurant Admin Dashboard Routes */}
                    <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
                      <Route index element={<AdminDashboard />} />
                      <Route path="products" element={<AdminProducts />} />
                      <Route path="categories" element={<AdminCategories />} />
                      <Route path="orders" element={<AdminOrders />} />
                      <Route path="operations" element={<AdminOperations />} />
                      <Route path="customers" element={<AdminCustomers />} />
                      <Route path="coupons" element={<AdminCoupons />} />
                      <Route path="reviews" element={<AdminReviews />} />
                      <Route path="inventory" element={<AdminInventory />} />
                      <Route path="staff" element={<AdminStaff />} />
                      <Route path="hr" element={<AdminHr />} />
                      <Route path="delivery" element={<AdminDelivery />} />
                      <Route path="reservations" element={<AdminReservations />} />
                      <Route path="reports" element={<AdminReports />} />
                      <Route path="notifications" element={<AdminNotifications />} />
                      <Route path="crm" element={<AdminCrm />} />
                      <Route path="branches" element={<AdminBranches />} />
                      <Route path="security" element={<AdminSecurity />} />
                      <Route path="settings" element={<AdminSettings />} />
                    </Route>

                    <Route
                      path="*"
                      element={
                        <StorefrontLayout>
                          <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
                            <h1 className="text-6xl font-black text-[#DC2626]">404</h1>
                            <p className="text-lg font-bold">Page Not Found</p>
                            <a href="/" className="bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-xs">
                              Return Home
                            </a>
                          </div>
                        </StorefrontLayout>
                      }
                    />
                  </Routes>
                </Router>
              </SocketProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
