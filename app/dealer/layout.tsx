"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  MapPin,
  UserCircle,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  DollarSign,
  History,
  FileText,
  Package,
  Bell,
  Trophy,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  Trash2,
  Zap,
  Headset,
  Ticket,
  Search
} from "lucide-react";
import { DealerAuthGuard } from "./DealerAuthGuard";

interface DealerInfo {
  dealer_id: number;
  full_name: string;
  business_name: string;
  email: string;
  phone?: string;
  address?: string;
  location?: string;
  gst_number?: string;
  status: string;
  unique_dealer_id?: string | null;
}

interface Notification {
  id: number | string;
  dealer_id: number;
  title: string;
  message: string;
  type: string;
  priority: string;
  is_read: boolean;
  sent_via_email: boolean;
  email_sent_at: string | null;
  created_by: string;
  created_at: string;
  read_at: string | null;
}

function DealerLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false); // Desktop: icon-only collapse toggle
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // Mobile: closed by default
  const [dealerInfo, setDealerInfo] = useState<DealerInfo | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Detect screen size
  useEffect(() => {
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // Restore sidebar collapsed preference (desktop, icon-only mode)
  useEffect(() => {
    if (localStorage.getItem('dealerSidebarCollapsed') === 'true') {
      setIsCollapsed(true);
    }
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('dealerSidebarCollapsed', String(next)); } catch (_) { /* ignore */ }
      return next;
    });
  };

  // Close notification / profile dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setIsNotificationOpen(false);
      }
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target as Node)
      ) {
        setIsProfileDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Fetch notifications
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    const fetchNotifications = async () => {
      try {
        const dealerId = localStorage.getItem('dealerId');
        if (!dealerId) return;

        // Fetch regular notifications
        const notifResponse = await fetch(`/api/dealer/notifications?dealerId=${dealerId}`, { signal });
        if (!notifResponse.ok) {
          console.warn('Notifications API returned:', notifResponse.status);
          return;
        }
        const notifData = await notifResponse.json();

        // Fetch inventory data for stock notifications
        const inventoryResponse = await fetch(`/api/dealer-inventory?dealerId=${dealerId}`, { signal });
        if (!inventoryResponse.ok) {
          console.warn('Inventory API returned:', inventoryResponse.status);
          return;
        }
        const inventoryData = await inventoryResponse.json();

        let allNotifications: Notification[] = [];

        // Add regular notifications
        if (notifData.success) {
          allNotifications = [...(notifData.notifications || [])];
        }

        // Add stock notifications
        if (inventoryData.success) {
          const LOW_STOCK_THRESHOLD = 5;
          const inventory = inventoryData.inventory || [];

          // Out of stock items
          const outOfStock = inventory.filter((item: any) => item.quantity_available === 0);
          if (outOfStock.length > 0) {
            const gmvLoss = outOfStock.reduce((sum: number, item: any) => {
              return sum + (parseFloat(item.dealer_sale_price) || 0);
            }, 0);

            allNotifications.push({
              id: 'stock-out',
              dealer_id: parseInt(dealerId),
              title: 'Out of Stock Alert',
              message: `${outOfStock.length} ${outOfStock.length === 1 ? 'product is' : 'products are'} out of stock. Potential GMV loss: RS ${gmvLoss.toLocaleString('en-IN')}`,
              type: 'stock',
              priority: 'high',
              is_read: false,
              sent_via_email: false,
              email_sent_at: null,
              created_by: 'system',
              created_at: new Date().toISOString(),
              read_at: null
            });
          }

          // Low stock items
          const lowStock = inventory.filter((item: any) =>
            item.quantity_available > 0 && item.quantity_available < LOW_STOCK_THRESHOLD
          );
          if (lowStock.length > 0) {
            allNotifications.push({
              id: 'stock-low',
              dealer_id: parseInt(dealerId),
              title: 'Low Stock Warning',
              message: `${lowStock.length} ${lowStock.length === 1 ? 'product has' : 'products have'} low stock (below ${LOW_STOCK_THRESHOLD} units). Restock soon to avoid stockouts.`,
              type: 'stock',
              priority: 'medium',
              is_read: false,
              sent_via_email: false,
              email_sent_at: null,
              created_by: 'system',
              created_at: new Date().toISOString(),
              read_at: null
            });
          }
        }

        // Add order progress update reminders
        try {
          const acceptedRes = await fetch(`/api/dealer-order-response?dealerId=${dealerId}&status=accepted`, { signal });
          if (acceptedRes.ok) {
            const acceptedData = await acceptedRes.json();
            const accepted: any[] = acceptedData.success ? (acceptedData.requests || []) : [];
            const ordersNeedingUpdate: { order_number: string; hoursAgo: number | null }[] = [];
            await Promise.all(
              accepted.map(async (order: any) => {
                try {
                  const pRes = await fetch(`/api/dealer/order-progress?orderId=${order.order_id}`, { signal });
                  if (!pRes.ok) return;
                  const pData = await pRes.json();
                  const updates: any[] = pData.updates || [];
                  if (updates.some((u: any) => u.is_delivery_done)) return;
                  if (updates.length === 0) {
                    ordersNeedingUpdate.push({ order_number: order.order_number, hoursAgo: null });
                  } else {
                    const last = updates[updates.length - 1];
                    const hoursAgo = (Date.now() - new Date(last.created_at).getTime()) / 3600000;
                    if (hoursAgo >= 20) ordersNeedingUpdate.push({ order_number: order.order_number, hoursAgo: Math.round(hoursAgo) });
                  }
                } catch (_) { /* silent */ }
              })
            );
            if (ordersNeedingUpdate.length > 0) {
              const orderList = ordersNeedingUpdate
                .map(o => o.hoursAgo === null ? `${o.order_number} (no update yet)` : `${o.order_number} (${o.hoursAgo}h ago)`)
                .join(', ');
              allNotifications.push({
                id: 'order-update-needed',
                dealer_id: parseInt(dealerId),
                title: `${ordersNeedingUpdate.length === 1 ? '1 order needs' : `${ordersNeedingUpdate.length} orders need`} a progress update`,
                message: `Please post a progress update for: ${orderList}. Keeping customers informed builds trust.`,
                type: 'order-update',
                priority: 'high',
                is_read: false,
                sent_via_email: false,
                email_sent_at: null,
                created_by: 'system',
                created_at: new Date().toISOString(),
                read_at: null
              });
            }
          }
        } catch (_) { /* silent */ }

        // Sort by priority and date
        allNotifications.sort((a, b) => {
          // Priority order: high > medium > low
          const priorityOrder: any = { high: 3, medium: 2, low: 1 };
          const priorityDiff = (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
          if (priorityDiff !== 0) return priorityDiff;

          // Then sort by date (newest first)
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

        setNotifications(allNotifications);
        setUnreadCount(allNotifications.filter(n => !n.is_read).length);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.error('Failed to fetch notifications:', error);
      }
    };

    fetchNotifications();

    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, []);

  const menuItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: "/dealer/dashboard" },
    { icon: ClipboardList, label: "Order Details", href: "/dealer/order-requests" },
    { icon: FileText, label: "Proforma", href: "/dealer/proforma" },
    { icon: Headset, label: "Services", href: "/dealer/services" },
    { icon: Trophy, label: "Rewards", href: "/dealer/rewards" },
    // { icon: MapPin, label: "Service Areas", href: "/dealer/service-areas" },
    { icon: DollarSign, label: "Pricing", href: "/dealer/pricing" },
    { icon: Package, label: "Stock", href: "/dealer/stock" },
    { icon: UserCircle, label: "Dealer Profile", href: "/dealer/profile" },
  ];

  useEffect(() => {
    const fetchDealerInfo = async () => {
      try {
        const dealerId = localStorage.getItem('dealerId');

        // If no dealer ID, don't redirect immediately - just log warning
        if (!dealerId) {
          console.warn('No dealer ID found in localStorage');
          return;
        }

        const response = await fetch(`/api/dealer/me?dealerId=${dealerId}`);
        const data = await response.json();

        if (data.success) {
          setDealerInfo(data.dealer);
        } else {
          console.error('Failed to fetch dealer info:', data.error);
        }
      } catch (error) {
        console.error('Failed to fetch dealer info:', error);
      }
    };

    fetchDealerInfo();
  }, []);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleLogout = async () => {
    const dealerId = localStorage.getItem('dealerId');
    const dealerName = dealerInfo?.full_name || localStorage.getItem('userName') || 'Dealer';

    if (dealerId) {
      try {
        await fetch('/api/login-activity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            entityType: 'dealer',
            entityId: String(dealerId),
            entityName: String(dealerName),
            portal: 'dealer',
            eventType: 'logout',
          })
        });
      } catch (error) {
        console.error('Failed to record dealer logout activity:', error);
      }
    }

    // Clear any stored auth data and redirect to login page
    localStorage.removeItem('authToken');
    localStorage.removeItem('dealerId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    sessionStorage.clear();
    window.location.href = "/login";
  };

  const markAsRead = async (notificationId: number | string) => {
    try {
      // Handle synthetic notifications (stock, order-update, etc.) — no DB record
      if (typeof notificationId === 'string') {
        setNotifications(prev =>
          prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
        return;
      }

      const dealerId = localStorage.getItem('dealerId');
      if (!dealerId) return;

      const response = await fetch('/api/dealer/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId, dealerId: parseInt(dealerId) })
      });

      const data = await response.json();

      if (data.success) {
        // Update local state
        setNotifications(prev =>
          prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const deleteNotification = async (notificationId: number | string) => {
    try {
      // Handle synthetic notifications (stock, order-update, etc.) — no DB record
      if (typeof notificationId === 'string') {
        const deletedNotification = notifications.find(n => n.id === notificationId);
        setNotifications(prev => prev.filter(n => n.id !== notificationId));
        if (deletedNotification && !deletedNotification.is_read) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
        return;
      }

      const dealerId = localStorage.getItem('dealerId');
      if (!dealerId) return;

      const response = await fetch(`/api/dealer/notifications?notificationId=${notificationId}&dealerId=${dealerId}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (data.success) {
        const deletedNotification = notifications.find(n => n.id === notificationId);
        setNotifications(prev => prev.filter(n => n.id !== notificationId));
        if (deletedNotification && !deletedNotification.is_read) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
      }
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'alert':
        return <AlertTriangle className="w-4 h-4 text-red-600" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'stock':
        return <Package className="w-4 h-4 text-orange-600" />;
      case 'order-update':
        return <Bell className="w-4 h-4 text-yellow-600" />;
      default:
        return <Info className="w-4 h-4 text-blue-600" />;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short'
    });
  };

  // Time-of-day greeting (PATKONS-style header)
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const firstName = dealerInfo?.full_name?.split(' ')[0] || 'Dealer';

  // Reusable notification dropdown (used in the single responsive header)
  const NotificationDropdown = () => (
    <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 max-h-[70vh] sm:max-h-125 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Notifications</h3>
          {unreadCount > 0 && (
            <span className="text-xs font-semibold text-indigo-500">
              {unreadCount} unread
            </span>
          )}
        </div>
      </div>

      {/* Notifications List */}
      <div className="overflow-y-auto flex-1">
        {notifications.length === 0 ? (
          <div className="p-8 text-center">
            <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No notifications yet</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 10).map((notification) => (
              <div
                key={notification.id}
                className={`p-4 hover:bg-slate-50 transition-colors cursor-pointer ${
                  !notification.is_read ? 'bg-indigo-50/50' : ''
                }`}
                onClick={() => {
                  if (!notification.is_read) {
                    markAsRead(notification.id);
                  }
                }}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-1">{getTypeIcon(notification.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 truncate">
                        {notification.title}
                      </h4>
                      {!notification.is_read && (
                        <div className="w-2 h-2 bg-indigo-600 rounded-full shrink-0 mt-1.5"></div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {notification.message}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(notification.created_at)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNotification(notification.id);
                        }}
                        className="text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50">
          <Link
            href="/dealer/notifications"
            onClick={() => setIsNotificationOpen(false)}
            className="text-sm font-semibold text-indigo-600 hover:underline block text-center"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#eef1fb]">
      {/* ───────────── Sidebar (PATKONS-style gradient with labels) ───────────── */}
      <aside className={`
        fixed left-0 top-0 h-screen z-50 flex flex-col
        bg-linear-to-b from-[#5b7cfa] via-[#6366f1] to-[#7c5cf5] text-white
        shadow-2xl transition-all duration-300 ease-in-out
        w-64 ${isCollapsed ? "md:w-20" : "md:w-64"}
        ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0
      `}>
        {/* Logo + collapse toggle */}
        <div className={`flex items-center h-16 shrink-0 px-6 ${isCollapsed ? "justify-between md:justify-center md:px-0" : "justify-between"}`}>
          <Link href="/dealer/dashboard" className={`flex items-center gap-2.5 ${isCollapsed ? "md:hidden" : ""}`}>
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shadow-inner">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">DEALER</span>
          </Link>

          {/* Desktop collapse / expand burger */}
          <button
            onClick={toggleCollapse}
            className="hidden md:flex w-9 h-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-colors"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand" : "Collapse"}
          >
            <Menu size={20} />
          </button>

          {/* Mobile close */}
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden text-white/80 hover:text-white"
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto py-6 space-y-1.5 scrollbar-thin ${isCollapsed ? "px-3 md:px-2" : "px-4"}`}>
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`group relative flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
                  isCollapsed ? "md:justify-center md:px-0" : ""
                } ${
                  isActive
                    ? "bg-white text-indigo-600 shadow-lg font-semibold"
                    : "text-white/80 hover:bg-white/10 hover:text-white font-medium"
                }`}
              >
                <item.icon size={20} className={`shrink-0 ${isActive ? "text-indigo-600" : ""}`} />
                <span className={isCollapsed ? "md:hidden" : ""}>{item.label}</span>
                {/* Tooltip when collapsed (desktop only) */}
                {isCollapsed && (
                  <span className="hidden md:group-hover:block absolute left-[calc(100%+0.5rem)] top-1/2 -translate-y-1/2 whitespace-nowrap bg-slate-800 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-xl z-50 pointer-events-none">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className={`pb-6 shrink-0 ${isCollapsed ? "px-3 md:px-2" : "px-4"}`}>
          <button
            onClick={handleLogout}
            className={`group relative flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium text-white/90 hover:bg-white/10 transition-all ${
              isCollapsed ? "md:justify-center md:px-0" : ""
            }`}
          >
            <LogOut size={20} className="shrink-0" />
            <span className={isCollapsed ? "md:hidden" : ""}>Log out</span>
            {isCollapsed && (
              <span className="hidden md:group-hover:block absolute left-[calc(100%+0.5rem)] top-1/2 -translate-y-1/2 whitespace-nowrap bg-slate-800 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-xl z-50 pointer-events-none">
                Log out
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* ───────────── Content column ───────────── */}
      <div className={`flex-1 flex flex-col min-h-screen min-w-0 transition-all duration-300 ${isCollapsed ? "md:ml-20" : "md:ml-64"}`}>
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#eef1fb]/85 backdrop-blur px-4 sm:px-6 lg:px-8 py-3.5 flex items-center gap-3 sm:gap-4">
          {/* Hamburger (mobile) */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden w-11 h-11 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-700 shrink-0"
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          {/* Greeting */}
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-bold text-slate-800 truncate">
              {greeting}, {firstName}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate">
              {dealerInfo?.business_name || 'Dealer Center'}
            </p>
          </div>

          {/* Search */}
          <div className="flex-1 max-w-md mx-auto hidden lg:block">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search here"
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white text-sm text-slate-700 placeholder:text-slate-400 shadow-sm border border-transparent focus:border-indigo-300 focus:outline-none"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {/* Claim */}
            <Link
              href="/dealer/service-support"
              className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600 transition-colors"
              title="Claim"
            >
              <Ticket className="w-5 h-5" />
            </Link>

            {/* Notification Bell */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                className="relative w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {isNotificationOpen && <NotificationDropdown />}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileDropdownRef}>
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-2 sm:gap-3 sm:pl-1 sm:pr-3 sm:py-1 rounded-full sm:bg-white sm:shadow-sm transition-all"
              >
                <div className="w-10 h-10 rounded-full bg-linear-to-br from-[#5b7cfa] to-[#7c5cf5] flex items-center justify-center text-white font-bold text-sm shadow-md">
                  {dealerInfo ? getInitials(dealerInfo.full_name) : 'D'}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-800 truncate max-w-32.5">
                      {dealerInfo?.full_name || 'Loading...'}
                    </p>
                    {dealerInfo?.unique_dealer_id && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-black bg-indigo-100 text-indigo-700 shrink-0">
                        #{dealerInfo.unique_dealer_id}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 truncate max-w-37.5">
                    {dealerInfo?.business_name || 'Dealer'}
                  </p>
                </div>
              </button>

              {/* Dropdown Menu */}
              {isProfileDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                  <Link
                    href="/dealer/profile"
                    onClick={() => setIsProfileDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <UserCircle className="w-4 h-4" />
                    My Profile
                  </Link>
                  <div className="border-t border-slate-100" />
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-4 py-3 text-sm text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain smooth-scroll" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehavior: 'contain' } as React.CSSProperties}>
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DealerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DealerAuthGuard>
      <DealerLayoutContent>{children}</DealerLayoutContent>
    </DealerAuthGuard>
  )
}
