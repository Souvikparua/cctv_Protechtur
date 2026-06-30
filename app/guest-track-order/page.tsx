// app/guest-track-order/page.tsx
'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import jsPDF from 'jspdf';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Activity,
  Package,
  CheckCircle2,
  CheckCheck,
  MapPin,
  Calendar,
  User,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  Search,
  Truck,
  Clock,
  Phone,
  Mail,
  Home,
} from 'lucide-react';

const PROGRESS_STATUS_OPTIONS = [
  { value: 'In Progress', emoji: '🔧' },
  { value: 'Order Packing Done', emoji: '📦' },
  { value: 'Order Dispatch', emoji: '🚚' },
  { value: 'Order Delivery Done', emoji: '✅' },
] as const;

function GuestTrackOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenParam = searchParams?.get('token');

  const [orderToken, setOrderToken] = useState(tokenParam || '');
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const trackOrder = async () => {
    if (!orderToken.trim()) {
      setError('Please enter your tracking token or order ID');
      return;
    }

    setLoading(true);
    setError('');
    setSearched(true);

    try {
      const response = await fetch('/api/guest-track-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderToken: orderToken.trim() }),
      });

      const data = await response.json();

      if (data.success) {
        setOrder(data.order);
        setError('');
      } else {
        setError(data.message || 'Order not found. Please check your tracking token or order ID.');
        setOrder(null);
      }
    } catch (err: any) {
      console.error('Track order error:', err);
      setError('Failed to fetch order details. Please try again.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  // Auto-track if token in URL
  useEffect(() => {
    if (tokenParam) {
      trackOrder();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getStatusColor = (status: string) => {
    const statusLower = status?.toLowerCase() || '';
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'order placed': 'bg-blue-100 text-blue-800 border-blue-200',
      'in progress': 'bg-blue-100 text-blue-800 border-blue-200',
      'in-progress': 'bg-blue-100 text-blue-800 border-blue-200',
      'order packing done': 'bg-orange-100 text-orange-800 border-orange-200',
      'order dispatch': 'bg-purple-100 text-purple-800 border-purple-200',
      'order delivery done': 'bg-green-100 text-green-800 border-green-200',
      verified: 'bg-blue-100 text-blue-800 border-blue-200',
      allocated: 'bg-purple-100 text-purple-800 border-purple-200',
      in_transit: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      delivered: 'bg-green-100 text-green-800 border-green-200',
      installation_pending: 'bg-orange-100 text-orange-800 border-orange-200',
      completed: 'bg-green-100 text-green-800 border-green-200',
      cancelled: 'bg-red-100 text-red-800 border-red-200',
    };
    return colors[statusLower] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getPaymentStatusColor = (status: string) => {
    const statusLower = status?.toLowerCase() || '';
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      paid: 'bg-green-100 text-green-800',
      'advance paid': 'bg-blue-100 text-blue-800',
      'advance_paid': 'bg-blue-100 text-blue-800',
      refunded: 'bg-gray-100 text-gray-800',
    };
    return colors[statusLower] || 'bg-gray-100 text-gray-800';
  };

  const formatStatus = (status: string) => {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const getDisplayStatus = (orderData: any) => {
    const rawStatus = orderData?.latestProgressStatus || orderData?.status || 'Unknown';
    const statusLower = String(rawStatus).toLowerCase();

    if (statusLower === 'awaiting dealer confirmation' || statusLower === 'pending admin review') {
      return 'Order Placed';
    }

    if (statusLower === 'accepted') {
      return 'In Progress';
    }

    if (statusLower === 'declined') {
      return 'Cancelled';
    }

    return rawStatus;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Not available';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleDownloadInvoice = async () => {
    if (!order?.order_id) return;

    setDownloadingInvoice(true);
    try {
      const phoneParam = order.customer_phone ? `?phone=${encodeURIComponent(order.customer_phone)}` : '';
      const response = await fetch(`/api/orders/${order.order_id}/invoice${phoneParam}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to fetch invoice data');
      }

      const { order: invoiceOrder, items, invoiceNumber } = data;
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      let cursorY = margin;

      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('PROTECHTUR', pageWidth / 2, cursorY, { align: 'center' });

      cursorY += 8;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text('Customer Invoice', pageWidth / 2, cursorY, { align: 'center' });

      cursorY += 12;
      doc.setFontSize(10);
      doc.text(`Invoice No: ${invoiceNumber}`, margin, cursorY);
      doc.text(`Order No: ${invoiceOrder.order_number}`, pageWidth - margin, cursorY, { align: 'right' });

      cursorY += 6;
      doc.text(`Date: ${new Date(invoiceOrder.created_at).toLocaleDateString('en-IN')}`, margin, cursorY);
      doc.text(`Payment Status: ${invoiceOrder.payment_status || 'N/A'}`, pageWidth - margin, cursorY, { align: 'right' });

      cursorY += 10;
      doc.setFont('helvetica', 'bold');
      doc.text('Bill To:', margin, cursorY);
      doc.setFont('helvetica', 'normal');
      cursorY += 5;
      doc.text(invoiceOrder.customer_name || 'N/A', margin, cursorY);
      cursorY += 5;
      doc.text(invoiceOrder.installation_address || 'N/A', margin, cursorY);
      cursorY += 5;
      const cityState = [invoiceOrder.city, invoiceOrder.state].filter(Boolean).join(', ');
      if (cityState) {
        doc.text(cityState, margin, cursorY);
        cursorY += 5;
      }
      if (invoiceOrder.pincode) {
        doc.text(`PIN: ${invoiceOrder.pincode}`, margin, cursorY);
        cursorY += 5;
      }
      if (invoiceOrder.customer_phone) {
        doc.text(`Phone: ${invoiceOrder.customer_phone}`, margin, cursorY);
        cursorY += 5;
      }

      cursorY += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('Item Description', margin, cursorY);
      doc.text('Qty', pageWidth - margin - 40, cursorY, { align: 'right' });
      doc.text('Rate', pageWidth - margin - 20, cursorY, { align: 'right' });
      doc.text('Total', pageWidth - margin, cursorY, { align: 'right' });

      cursorY += 4;
      doc.setDrawColor(180, 180, 180);
      doc.line(margin, cursorY, pageWidth - margin, cursorY);
      cursorY += 6;
      doc.setFont('helvetica', 'normal');

      let itemsTotal = 0;
      items.forEach((item: any, index: number) => {
        if (cursorY > 270) {
          doc.addPage();
          cursorY = margin;
        }
        doc.text(item.item_name || 'Item', margin, cursorY);
        doc.text(String(item.quantity || 0), pageWidth - margin - 40, cursorY, { align: 'right' });
        doc.text(`Rs ${Number(item.unit_price || 0).toFixed(2)}`, pageWidth - margin - 20, cursorY, { align: 'right' });
        doc.text(`Rs ${Number(item.total_price || 0).toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });
        itemsTotal += Number(item.total_price || 0);
        cursorY += 6;
      });

      cursorY += 6;
      doc.setDrawColor(180, 180, 180);
      doc.line(margin, cursorY, pageWidth - margin, cursorY);
      cursorY += 6;
      doc.setFont('helvetica', 'bold');
      doc.text('Subtotal', pageWidth - margin - 40, cursorY, { align: 'right' });
      doc.text(`Rs ${itemsTotal.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });

      const deliveryCharges = Number(invoiceOrder.delivery_charges || 0);
      const installationCharges = Number(invoiceOrder.installation_charges || 0);
      const taxAmount = Number(invoiceOrder.tax_amount || 0);
      const discountAmount = Number(invoiceOrder.discount_amount || 0);

      if (installationCharges) {
        cursorY += 6;
        doc.setFont('helvetica', 'normal');
        doc.text('Installation Charges', pageWidth - margin - 40, cursorY, { align: 'right' });
        doc.text(`Rs ${installationCharges.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });
      }
      if (deliveryCharges) {
        cursorY += 6;
        doc.text('Delivery Charges', pageWidth - margin - 40, cursorY, { align: 'right' });
        doc.text(`Rs ${deliveryCharges.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });
      }
      if (taxAmount) {
        cursorY += 6;
        doc.text('Tax Amount', pageWidth - margin - 40, cursorY, { align: 'right' });
        doc.text(`Rs ${taxAmount.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });
      }
      if (discountAmount) {
        cursorY += 6;
        doc.text('Discount', pageWidth - margin - 40, cursorY, { align: 'right' });
        doc.text(`- Rs ${discountAmount.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });
      }

      const grandTotal = Number(invoiceOrder.total_amount || 0);
      cursorY += 8;
      doc.setFont('helvetica', 'bold');
      doc.text('Grand Total', pageWidth - margin - 40, cursorY, { align: 'right' });
      doc.text(`Rs ${grandTotal.toFixed(2)}`, pageWidth - margin, cursorY, { align: 'right' });

      const fileName = `Invoice-${invoiceNumber || invoiceOrder.order_number || order.order_token}.pdf`;
      doc.save(fileName);
    } catch (err: any) {
      console.error('Guest invoice download failed:', err);
      setError('Failed to download invoice. Please try again.');
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const getCodPaymentBreakdown = (orderData: any) => {
    const paymentSummary = orderData?.paymentSummary || {};
    const total = parseFloat(String(paymentSummary.total_amount || orderData?.total_amount || 0));
    const advancePaid = parseFloat(String(paymentSummary.amount_already_paid || orderData?.advance_amount || 0));
    const safeAdvancePaid = Number.isFinite(advancePaid) ? Math.max(0, advancePaid) : 0;
    const pendingFromSummary = parseFloat(String(paymentSummary.amount_pending_on_delivery || 0));
    const pendingOnDelivery = Number.isFinite(pendingFromSummary)
      ? Math.max(0, pendingFromSummary)
      : Math.max(0, total - safeAdvancePaid);

    return {
      advancePaid: safeAdvancePaid,
      pendingOnDelivery,
    };
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      <Navbar />

      <section className="pt-28 sm:pt-32 pb-12 sm:pb-20">
        <div className="container mx-auto px-4 max-w-4xl">
          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-[#e63946] rounded-full mb-4">
              <Package className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-3">
              Track Your Order
            </h1>
            <p className="text-slate-600 text-lg">
              Enter your tracking token or order ID to view order status
            </p>
          </div>

          {/* Search Card */}
          <Card className="mb-8 shadow-lg">
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="orderToken" className="text-base font-semibold">
                    Tracking Token / Order ID
                  </Label>
                  <p className="text-sm text-slate-600 mb-2">
                    Use your tracking token (TRK-YYYYMMDD-XXXXXXXX) or your order ID/number.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      id="orderToken"
                      type="text"
                      placeholder="e.g., TRK-20260212-ABC12345 or PR-190326-040"
                      value={orderToken}
                      onChange={(e) => setOrderToken(e.target.value.toUpperCase())}
                      onKeyPress={(e) => e.key === 'Enter' && trackOrder()}
                      className="flex-1 h-12 text-lg"
                      disabled={loading}
                    />
                    <Button
                      onClick={trackOrder}
                      disabled={loading || !orderToken.trim()}
                      className="bg-[#e63946] hover:bg-[#c62936] h-12 px-8"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Tracking...
                        </>
                      ) : (
                        <>
                          <Search className="w-5 h-5 mr-2" />
                          Track Order
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
                    <p className="text-red-700 font-medium">{error}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Order Details */}
          {order && (
            (() => {
              const displayStatus = getDisplayStatus(order);
              return (
            <div className="space-y-6">
              {/* Success Message */}
              <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded-lg flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-green-600 mt-0.5" />
                <div>
                  <p className="font-bold text-green-900">Order Found!</p>
                  <p className="text-green-700 text-sm">
                    Your order is being processed. Details are shown below.
                  </p>
                </div>
              </div>

              {/* Order Overview Card */}
              <Card className="shadow-lg">
                <CardHeader className="bg-slate-900 text-white">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-2xl mb-2">
                        Order #{order.order_number}
                      </CardTitle>
                      <p className="text-slate-300 text-sm">
                        Placed on {formatDate(order.created_at)}
                      </p>
                    </div>
                    <Badge className={`${getStatusColor(displayStatus)} border-2 text-sm font-semibold py-1 px-3`}>
                      {formatStatus(displayStatus)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    {/* Customer Info */}
                    <div className="space-y-4">
                      <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                        <User className="w-5 h-5 text-[#e63946]" />
                        Customer Information
                      </h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex gap-2">
                          <span className="text-slate-600 font-medium">Name:</span>
                          <span className="text-slate-900">{order.customer_name}</span>
                        </div>
                        <div className="flex gap-2">
                          <Phone className="w-4 h-4 text-slate-400 mt-0.5" />
                          <span className="text-slate-900">{order.customer_phone}</span>
                        </div>
                        {order.customer_email && (
                          <div className="flex gap-2">
                            <Mail className="w-4 h-4 text-slate-400 mt-0.5" />
                            <span className="text-slate-900">{order.customer_email}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Delivery Address */}
                    <div className="space-y-4">
                      <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-[#e63946]" />
                        Delivery Address
                      </h3>
                      <div className="text-sm text-slate-900">
                        <p>{order.installation_address}</p>
                        {order.city && <p>{order.city}</p>}
                        {order.state && <p>{order.state}</p>}
                        <p className="font-medium mt-1">PIN: {order.pincode}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t mt-6 pt-6">
                    <div className="grid md:grid-cols-3 gap-4 flex-1">
                      {/* Payment Info */}
                      <div>
                        <p className="text-xs text-slate-600 mb-1">Payment Method</p>
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-slate-400" />
                          <span className="font-medium text-slate-900">
                            {order.payment_method === 'cod' ? 'Cash on Delivery' : 'Online Payment'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-slate-600 mb-1">Payment Status</p>
                        <Badge className={getPaymentStatusColor(order.payment_status)}>
                          {formatStatus(order.payment_status)}
                        </Badge>
                      </div>

                      <div>
                        <p className="text-xs text-slate-600 mb-1">Total Amount</p>
                        <p className="font-bold text-xl text-[#e63946]">
                          RS {parseFloat(order.total_amount).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      onClick={handleDownloadInvoice}
                      disabled={downloadingInvoice}
                      className="border-slate-300 text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      {downloadingInvoice ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4 mr-2" />
                          Download Invoice
                        </>
                      )}
                    </Button>
                  </div>

                  {(() => {
                    const paymentSummary = order.paymentSummary || {};
                    const actualPrice = parseFloat(String(paymentSummary.actual_price || order.products_total || order.subtotal || 0)) || 0;
                    const installationCharges = parseFloat(String(paymentSummary.installation_charges || order.installation_charges || 0)) || 0;
                    const amcCharges = parseFloat(String(paymentSummary.amc_charges || order.amc_cost || 0)) || 0;
                    const deliveryCharges = parseFloat(String(paymentSummary.delivery_charges || order.delivery_charges || 0)) || 0;
                    const gstAmount = parseFloat(String(paymentSummary.gst_amount || order.tax_amount || 0)) || 0;
                    const codExtraCharges = parseFloat(String(paymentSummary.cod_extra_charges || 0)) || 0;
                    const totalAmount = parseFloat(String(paymentSummary.total_amount || order.total_amount || 0)) || 0;
                    const isCOD = String(order.payment_method || '').toLowerCase() === 'cod';

                    return (
                      <div className="border-t mt-6 pt-6">
                        <h4 className="text-sm font-bold text-slate-900 mb-3">Payment Breakdown</h4>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">Actual Product Price</span>
                            <span className="font-semibold text-slate-900">RS {actualPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          {installationCharges > 0 && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-600">Installation Charges</span>
                              <span className="font-semibold text-slate-900">RS {installationCharges.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          )}
                          {amcCharges > 0 && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-600">AMC Charges</span>
                              <span className="font-semibold text-slate-900">RS {amcCharges.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          )}
                          {deliveryCharges > 0 && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-600">Delivery Charges</span>
                              <span className="font-semibold text-slate-900">RS {deliveryCharges.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">GST (18%)</span>
                            <span className="font-semibold text-slate-900">RS {gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          {isCOD && codExtraCharges > 0 && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-slate-600">COD Extra Charges</span>
                              <span className="font-semibold text-slate-900">RS {codExtraCharges.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          )}
                          <div className="border-t pt-2 mt-2 flex items-center justify-between text-sm">
                            <span className="font-bold text-slate-800">Total Payment</span>
                            <span className="font-black text-[#e63946]">RS {totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {order.payment_method === 'cod' && (() => {
                    const codPayment = getCodPaymentBreakdown(order);

                    return (
                      <div className="border-t mt-6 pt-6">
                        <h4 className="text-sm font-bold text-slate-900 mb-3">COD Payment Summary</h4>
                        <div className="grid md:grid-cols-2 gap-3">
                          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                            <p className="text-xs font-semibold uppercase text-green-700">Already Paid</p>
                            <p className="text-xl font-bold text-green-800 mt-1">
                              RS {codPayment.advancePaid.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                            <p className="text-xs font-semibold uppercase text-amber-700">Pay on Delivery</p>
                            <p className="text-xl font-bold text-amber-800 mt-1">
                              RS {codPayment.pendingOnDelivery.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Delivery Dates */}
                  {(order.expected_delivery_date || order.actual_delivery_date) && (
                    <div className="border-t mt-6 pt-6 flex gap-6">
                      {order.expected_delivery_date && (
                        <div className="flex items-center gap-3">
                          <Clock className="w-5 h-5 text-blue-600" />
                          <div>
                            <p className="text-xs text-slate-600">Expected Delivery</p>
                            <p className="font-medium text-slate-900">
                              {new Date(order.expected_delivery_date).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>
                      )}
                      {order.actual_delivery_date && (
                        <div className="flex items-center gap-3">
                          <Truck className="w-5 h-5 text-green-600" />
                          <div>
                            <p className="text-xs text-slate-600">Delivered On</p>
                            <p className="font-medium text-slate-900">
                              {formatDate(order.actual_delivery_date)}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}


                </CardContent>
              </Card>

              {/* Order Items */}
              {order.items && order.items.length > 0 && (
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="w-5 h-5 text-[#e63946]" />
                      Order Items
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="divide-y">
                      {order.items.map((item: any, index: number) => (
                        <div key={item.item_id || index} className="py-4 flex justify-between items-center">
                          <div className="flex-1">
                            <p className="font-medium text-slate-900">{item.item_name}</p>
                            {item.product_code && <p className="text-xs text-slate-500 font-bold">{item.product_code}</p>}
                            {item.item_description && (
                              <p className="text-sm text-slate-600">{item.item_description}</p>
                            )}
                            <p className="text-xs text-slate-500 mt-1">
                              {item.item_type} • Qty: {item.quantity}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900">
                              RS {parseFloat(item.total_price).toLocaleString('en-IN')}
                            </p>
                            <p className="text-xs text-slate-500">
                              RS {parseFloat(item.unit_price).toLocaleString('en-IN')} each
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t pt-4 mt-4">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Subtotal:</span>
                          <span className="text-slate-900">
                            RS {parseFloat(order.subtotal || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {order.installation_charges > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-600">Installation:</span>
                            <span className="text-slate-900">
                              RS {parseFloat(order.installation_charges).toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                        {order.delivery_charges > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-600">Delivery:</span>
                            <span className="text-slate-900">
                              RS {parseFloat(order.delivery_charges).toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                        {order.tax_amount > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-600">Tax:</span>
                            <span className="text-slate-900">
                              RS {parseFloat(order.tax_amount).toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                        {order.discount_amount > 0 && (
                          <div className="flex justify-between text-green-600">
                            <span>Discount:</span>
                            <span>-RS {parseFloat(order.discount_amount).toLocaleString('en-IN')}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-lg font-bold border-t pt-2 mt-2">
                          <span className="text-slate-900">Total:</span>
                          <span className="text-[#e63946]">
                            RS {parseFloat(order.total_amount).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}


              {/* Order Timeline — customer-visible events only */}
              {order.statusHistory && order.statusHistory.length > 0 && false && (
                <Card className="shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-[#e63946]" />
                      Order Timeline
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {order.statusHistory.map((history: any, index: number) => (
                        <div key={index} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <div className={`w-3 h-3 rounded-full ${index === 0 ? 'bg-[#e63946]' : 'bg-slate-300'}`} />
                            {index < order.statusHistory.length - 1 && (
                              <div className="w-0.5 h-full bg-slate-200 mt-2" />
                            )}
                          </div>
                          <div className="flex-1 pb-8">
                            <div className="flex justify-between items-start mb-1">
                              <Badge className={`${getStatusColor(history.status)} text-xs`}>
                                {history.status === 'Awaiting Dealer Confirmation' ? 'Being Processed' : formatStatus(history.status)}
                              </Badge>
                              <span className="text-xs text-slate-500">
                                {formatDate(history.created_at)}
                              </span>
                            </div>
                            <p className="text-sm text-slate-700 mt-2">{history.remarks}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

            </div>
              );
            })()
          )}

          {/* No Results State */}
          {searched && !order && !loading && (
            <Card className="shadow-lg">
              <CardContent className="pt-10 pb-10 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-slate-100 rounded-full mb-4">
                  <Package className="w-8 h-8 text-slate-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">No Order Found</h3>
                <p className="text-slate-600 mb-6">
                  Please check your tracking token and try again.
                </p>
                <Button onClick={() => router.push('/categories')} variant="outline">
                  Continue Shopping
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default function GuestTrackOrderPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#e63946]" />
      </div>
    }>
      <GuestTrackOrderContent />
    </Suspense>
  );
}
