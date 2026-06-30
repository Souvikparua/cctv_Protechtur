'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronRight, ShoppingCart, Package, LogIn, UserCircle2, Minus, Plus } from 'lucide-react';
import { CODAdvanceDialog } from '@/components/CODAdvanceDialog';
import { CustomerAuthModal } from '@/components/customer-auth-modal';
import LeafletLocationPicker from '@/components/leaflet-location-picker';

interface InstallationSettings {
  installationCost: number;
  codAdvanceAmount: number;
  codPercentage: number;
  amcOptions: {
    with_1year: number;
    with_2year: number;
    without_1year: number;
    without_2year: number;
  };
}

interface CartItem {
  id: string;
  product_code?: string;
  name: string;
  price: number;
  image?: string;
  category?: string;
  quantity?: number;
}

function BuyNowContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = searchParams?.get('productId');
  const productName = searchParams?.get('productName');
  const productPrice = searchParams?.get('price');
  const productQty = searchParams?.get('qty');
  const itemsParam = searchParams?.get('items');
  
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [withInstallation, setWithInstallation] = useState(false);
  const [withAmc, setWithAmc] = useState(false);
  const [amcMaterial, setAmcMaterial] = useState<'with' | 'without' | null>(null);
  const [amcDuration, setAmcDuration] = useState<'1year' | '2year' | null>(null);
  const [settings, setSettings] = useState<InstallationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCODDialog, setShowCODDialog] = useState(false);
  const [pendingOrderNumber, setPendingOrderNumber] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);
  const [pendingPaymentMethod, setPendingPaymentMethod] = useState<'cod' | 'razorpay' | null>(null);
  
  // Referral and rewards state
  const [referralCode, setReferralCode] = useState('');
  const [referralDiscount, setReferralDiscount] = useState(0);
  const [referralValidated, setReferralValidated] = useState(false);
  const [referralError, setReferralError] = useState('');
  const [validatingReferral, setValidatingReferral] = useState(false);
  
  const [availablePoints, setAvailablePoints] = useState(0);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [pointsDiscount, setPointsDiscount] = useState(0);
  const [loadingPoints, setLoadingPoints] = useState(false);

  const getProductCode = (item: CartItem) => {
    if (item.product_code) return item.product_code;
    if (/^PIC\d+$/i.test(item.id || '')) return String(item.id).toUpperCase();
    if (/^\d+$/.test(item.id || '')) return `PIC${String(item.id).padStart(3, '0')}`;
    return null;
  };

  const normalizeItems = (items: CartItem[]) => {
    return items.map((item) => ({
      ...item,
      quantity: Math.max(1, Number(item.quantity) || 1),
    }));
  };

  const updateItemQuantity = (id: string, category: string | undefined, nextQuantity: number) => {
    const normalizedQty = Math.floor(nextQuantity);
    setCartItems((prev) => {
      if (!Number.isFinite(normalizedQty)) return prev;
      if (normalizedQty <= 0) {
        return prev.filter((item) => !(item.id === id && item.category === category));
      }

      const updated = prev.map((item) => {
        if (item.id === id && item.category === category) {
          return { ...item, quantity: normalizedQty };
        }
        return item;
      });

      localStorage.setItem('buyNowCart', JSON.stringify(updated));
      localStorage.setItem('cartCheckout', JSON.stringify(updated));
      localStorage.setItem('cart', JSON.stringify(updated));

      return updated;
    });
  };

  // Check if user is logged in and fetch rewards info
  useEffect(() => {
    const token = localStorage.getItem('customerToken');
    const storedEmail = localStorage.getItem('customerEmail');
    const storedName = localStorage.getItem('customerName');
    const storedPhone = localStorage.getItem('customerPhone');
    const storedAddress = localStorage.getItem('customerAddress');
    const storedPincode = localStorage.getItem('customerPincode');
    const storedCity = localStorage.getItem('customerCity');
    const storedLandmark = localStorage.getItem('customerLandmark');
    const storedDistrict = localStorage.getItem('customerDistrict');
    const storedState = localStorage.getItem('customerState');
    const storedGstin = localStorage.getItem('customerGSTNumber');

    setIsLoggedIn(!!token);

    if (storedName) setCustomerName(storedName);
    if (storedEmail) setEmail(storedEmail);
    if (storedPhone) setPhone(storedPhone);
    if (storedAddress) setAddress(storedAddress);
    if (storedPincode) setPinCode(storedPincode);
    if (storedCity) setCity(storedCity);
    if (storedLandmark) setLandmark(storedLandmark);
    if (storedDistrict) setDistrict(storedDistrict);
    if (storedState) setState(storedState);
    if (storedGstin) setGstNumber(storedGstin);

    if (token && storedEmail) {
      fetchAvailablePoints(storedEmail);
      hydrateCustomerProfile(storedEmail);
    }
  }, []);

  useEffect(() => {
    const handleCustomerProfileUpdate = () => {
      const userEmail = localStorage.getItem('customerEmail');
      if (userEmail) {
        hydrateCustomerProfile(userEmail);
      }
    };

    window.addEventListener('customer-profile-updated', handleCustomerProfileUpdate);

    return () => {
      window.removeEventListener('customer-profile-updated', handleCustomerProfileUpdate);
    };
  }, []);
  
  const fetchAvailablePoints = async (userEmail: string) => {
    setLoadingPoints(true);
    try {
      const response = await fetch('/api/rewards/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerEmail: userEmail }),
      });
      
      const data = await response.json();
      if (data.success) {
        setAvailablePoints(data.customer.rewardPoints || 0);
      }
    } catch (error) {
      console.error('Error fetching points:', error);
    } finally {
      setLoadingPoints(false);
    }
  };
  
  const handleValidateReferral = async () => {
    if (!referralCode.trim()) {
      setReferralError('Please enter a referral code');
      return;
    }
    
    setValidatingReferral(true);
    setReferralError('');
    
    try {
      const response = await fetch('/api/referral/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          referralCode: referralCode.trim(), 
          customerEmail: email 
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setReferralValidated(true);
        setReferralDiscount(data.discount || 50);
        setReferralError('');
      } else {
        setReferralError(data.error || 'Invalid referral code');
        setReferralValidated(false);
        setReferralDiscount(0);
      }
    } catch (error) {
      setReferralError('Failed to validate referral code');
      setReferralValidated(false);
      setReferralDiscount(0);
    } finally {
      setValidatingReferral(false);
    }
  };
  
  const handleApplyPoints = () => {
    if (pointsToRedeem <= 0) {
      alert('Please enter points to redeem');
      return;
    }
    
    if (pointsToRedeem > availablePoints) {
      alert('Insufficient points available');
      return;
    }
    
    // 1 point = 1 currency unit
    setPointsDiscount(pointsToRedeem);
  };
  
  const handleRemovePoints = () => {
    setPointsToRedeem(0);
    setPointsDiscount(0);
  };

  // Load Razorpay script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  // Customer details form
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [landmark, setLandmark] = useState('');
  // Exact map-pinned customer location (used to assign the nearest dealer)
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  // PIN code auto-detection state
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeDetected, setPincodeDetected] = useState(false);
  const [pincodeError, setPincodeError] = useState('');
  const [autoFilledFields, setAutoFilledFields] = useState<string[]>([]);
  const [gstNumber, setGstNumber] = useState('');

  const hydrateCustomerProfile = async (customerEmail: string) => {
    try {
      const response = await fetch(`/api/customer/profile?customerEmail=${encodeURIComponent(customerEmail)}`);
      const data = await response.json();

      if (data.success && data.customer) {
        const customer = data.customer;
        if (customer.full_name) {
          setCustomerName(customer.full_name);
          localStorage.setItem('customerName', customer.full_name);
        }
        if (customer.phone) {
          setPhone(customer.phone);
          localStorage.setItem('customerPhone', customer.phone);
        }
        if (customer.address) {
          setAddress(customer.address);
          localStorage.setItem('customerAddress', customer.address);
        }
        if (customer.pincode) {
          setPinCode(String(customer.pincode));
          localStorage.setItem('customerPincode', String(customer.pincode));
        }
        if (customer.city) {
          setCity(customer.city);
          localStorage.setItem('customerCity', customer.city);
        }
        if (customer.gstin) {
          setGstNumber(customer.gstin);
          localStorage.setItem('customerGSTNumber', customer.gstin);
        }
        if (customer.landmark) {
          setLandmark(customer.landmark);
          localStorage.setItem('customerLandmark', customer.landmark);
        }
        if (customer.district) {
          setDistrict(customer.district);
          localStorage.setItem('customerDistrict', customer.district);
        }
        if (customer.state) {
          setState(customer.state);
          localStorage.setItem('customerState', customer.state);
        }
      }
    } catch (error) {
      console.error('Error fetching customer profile:', error);
    }
  }

  // Auto-detect location from 6-digit PIN code using India Post API
  useEffect(() => {
    if (pinCode.length !== 6) {
      setPincodeDetected(false);
      setPincodeError('');
      if (pinCode.length === 0) setAutoFilledFields([]);
      return;
    }

    const hasLocation = Boolean(city || district || state);
    if (hasLocation) {
      setPincodeDetected(true);
      setPincodeError('');
      return;
    }
    let cancelled = false;
    const lookup = async () => {
      setPincodeLoading(true);
      setPincodeError('');
      try {
        const res = await fetch(`https://api.postalpincode.in/pincode/${pinCode}`);
        const data = await res.json();
        if (cancelled) return;
        if (data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
          const po = data[0].PostOffice[0];
          const filled: string[] = [];
          // Only overwrite if blank or previously auto-filled
          if (!state || autoFilledFields.includes('state')) {
            setState(po.State || '');
            filled.push('state');
          }
          if (!district || autoFilledFields.includes('district')) {
            setDistrict(po.District || '');
            filled.push('district');
          }
          if (!city || autoFilledFields.includes('city')) {
            // Division is usually the main city/area in India Post data
            setCity(po.Division || po.Block || po.Name || '');
            filled.push('city');
          }
          setAutoFilledFields(filled);
          setPincodeDetected(true);
        } else {
          if (!hasLocation) {
            setPincodeError('PIN code not found');
            setPincodeDetected(false);
          }
        }
      } catch {
        if (!cancelled) {
          if (!hasLocation) {
            setPincodeError('Could not look up PIN code');
            setPincodeDetected(false);
          }
        }
      } finally {
        if (!cancelled) setPincodeLoading(false);
      }
    };
    lookup();
    return () => { cancelled = true; };
  }, [pinCode, city, district, state]);

  useEffect(() => {
    if (pinCode.length === 6 && (city || district || state)) {
      setPincodeDetected(true);
      setPincodeError('');
    }
  }, [pinCode, city, district, state]);

  useEffect(() => {
    let loaded = false;

    // Priority 1: Load from buyNowCart (set by "Buy Now" buttons / cart handoff)
    const buyNowCart = localStorage.getItem('buyNowCart');
    if (buyNowCart) {
      try {
        const items = JSON.parse(buyNowCart);
        if (Array.isArray(items) && items.length > 0) {
          setCartItems(normalizeItems(items));
          // Defer the clear: React StrictMode (dev) mounts effects twice, and a
          // synchronous removeItem here would leave the second mount with an empty
          // cart (the "RS 0 / 0 items" bug). The timeout runs after both passes.
          setTimeout(() => localStorage.removeItem('buyNowCart'), 0);
          loaded = true;
        }
      } catch (error) {
        console.error('Error parsing buyNowCart:', error);
      }
    }

    // Priority 2: Load from URL items parameter (fallback)
    if (!loaded && itemsParam) {
      try {
        const items = JSON.parse(itemsParam);
        if (Array.isArray(items) && items.length > 0) {
          setCartItems(normalizeItems(items));
          loaded = true;
        }
      } catch (error) {
        console.error('Error parsing cart items:', error);
      }
    }

    // Priority 3: Single product from direct Buy Now (query params)
    if (!loaded && productId && productName && productPrice) {
      const parsedQty = Math.max(1, parseInt(productQty || '1', 10) || 1);
      setCartItems([{
        id: productId,
        name: productName,
        price: parseFloat(productPrice),
        quantity: parsedQty,
      }]);
      loaded = true;
    }

    // Priority 4: Load from regular cart if nothing else
    if (!loaded) {
      const savedCart = localStorage.getItem('cart');
      if (savedCart) {
        try {
          const items = JSON.parse(savedCart);
          setCartItems(normalizeItems(items));
        } catch (error) {
          console.error('Error loading cart:', error);
        }
      }
    }

    fetchSettings();
  }, [itemsParam, productId, productName, productPrice, productQty]);

  const fetchSettings = async () => {
    try {
      // Fetch installation charges from quotation settings
      const quotationRes = await fetch('/api/quotation-settings');
      const quotationData = await quotationRes.json();
      
      // Fetch AMC options from installation settings
      const amcRes = await fetch('/api/installation-settings');
      const amcData = await amcRes.json();
      
      console.log('Quotation settings response:', quotationData);
      console.log('Installation charges value:', quotationData.settings?.installation_charges_base);
      console.log('AMC settings response:', amcData);
      console.log('🔍 COD Advance Amount from API:', amcData.settings?.codAdvanceAmount);
      console.log('🔍 COD Advance Amount type:', typeof amcData.settings?.codAdvanceAmount);
      
      const installationCost = quotationData.settings?.installation_charges_base 
        ? parseFloat(quotationData.settings.installation_charges_base)
        : 5000;
      
      console.log('Final installation cost:', installationCost);
      
      if (quotationData && amcData.success) {
        const codAmount = amcData.settings?.codAdvanceAmount ?? 200;
        const codPercent = amcData.settings?.codPercentage ?? 10;
        console.log('💰 Using COD Advance Amount:', codAmount);
        console.log('📊 Using COD Percentage:', codPercent);
        
        setSettings({
          installationCost: installationCost,
          codAdvanceAmount: codAmount,
          codPercentage: codPercent,
          amcOptions: amcData.settings.amcOptions
        });
        console.log('Settings loaded:', {
          installationCost: installationCost,
          codAdvanceAmount: codAmount,
          codPercentage: codPercent,
          amcOptions: amcData.settings.amcOptions
        });
      } else {
        // Set default settings if API fails
        setSettings({
          installationCost: installationCost,
          codAdvanceAmount: 200,
          codPercentage: 10,
          amcOptions: {
            with_1year: 400,
            with_2year: 700,
            without_1year: 250,
            without_2year: 200
          }
        });
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      // Set default settings on error
      setSettings({
        installationCost: 5000,
        codAdvanceAmount: 200,
        codPercentage: 10,
        amcOptions: {
          with_1year: 400,
          with_2year: 700,
          without_1year: 250,
          without_2year: 200
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateTotal = () => {
    // Calculate total product price from all cart items with quantities
    let total = cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    
    if (withInstallation && settings) {
      total += settings.installationCost;
    }
    
    if (withAmc && settings && amcMaterial && amcDuration) {
      const key = `${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions;
      total += (settings.amcOptions[key] || 0);
    }
    
    // Apply referral discount
    if (referralValidated && referralDiscount > 0) {
      total -= referralDiscount;
    }
    
    // Apply points discount
    if (pointsDiscount > 0) {
      total -= pointsDiscount;
    }
    
    // Ensure total doesn't go below 0
    return Math.max(0, total);
  };

  const roundTo2 = (value: number) => Math.round(value * 100) / 100;

  const calculateGST = (amount: number) => {
    return roundTo2(Math.max(0, amount) * 0.18);
  };

  const calculateTotalWithGST = () => {
    const subtotal = calculateTotal();
    return roundTo2(subtotal + calculateGST(subtotal));
  };

  const calculateCODTotalWithGST = () => {
    if (!settings) return calculateTotalWithGST();
    const subtotal = calculateTotal();
    const taxableAmount = roundTo2(subtotal + settings.codAdvanceAmount);
    return roundTo2(taxableAmount + calculateGST(taxableAmount));
  };

  const getProductsTotal = () => {
    return cartItems.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
  };

  const getTotalItems = () => {
    return cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
  };

  const calculateCODAdvancePayment = () => {
    if (!settings) return 0;
    
    const subtotal = calculateTotal();
    const taxableAmount = roundTo2(subtotal + settings.codAdvanceAmount);
    const baseAmount = roundTo2(taxableAmount + calculateGST(taxableAmount));
    
    // Calculate percentage advance payment
    const advancePayment = (baseAmount * settings.codPercentage) / 100;
    return roundTo2(advancePayment);
  };

  const handleConfirm = () => {
    // Store order details and proceed to checkout
    const orderDetails = {
      products: cartItems,
      productsTotal: getProductsTotal(),
      withInstallation,
      installationCost: withInstallation ? settings?.installationCost : 0,
      withAmc,
      amcDetails: withAmc && amcMaterial && amcDuration ? { material: amcMaterial, duration: amcDuration } : null,
      amcCost: withAmc && settings && amcMaterial && amcDuration ? (settings.amcOptions[`${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions] || 0) : 0,
      total: calculateTotal(),
      gstNumber,
      customerDetails: {
        name: customerName,
        email,
        phone,
        address,
        city,
        state,
        district,
        pinCode,
        landmark,
      },
    };

    localStorage.setItem('orderDetails', JSON.stringify(orderDetails));
    router.push('/checkout');
  };

  const validateForm = () => {
    if (!customerName.trim()) return { valid: false, message: 'Name is required' };
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { valid: false, message: 'Valid email is required' };
    if (!phone.trim() || !/^\d{10}$/.test(phone)) return { valid: false, message: 'Valid 10-digit phone number is required' };
    if (!address.trim()) return { valid: false, message: 'Address is required' };
    if (!city.trim()) return { valid: false, message: 'City is required' };
    if (!state.trim()) return { valid: false, message: 'State is required' };
    if (!district.trim()) return { valid: false, message: 'District is required' };
    if (!pinCode.trim() || !/^\d{6}$/.test(pinCode)) return { valid: false, message: 'Valid 6-digit PIN code is required' };
    if (latitude == null || longitude == null) return { valid: false, message: 'Please mark your exact location on the map' };
    return { valid: true, message: '' };
  };

  const handleRazorpay = async () => {
    // Guest checkout enabled - no login required
    const validation = validateForm();
    if (!validation.valid) {
      alert(validation.message);
      return;
    }

    try {
      // First create order in database
      const orderResult = await submitOrder('razorpay');
      if (!orderResult) return;

      const { orderNumber, totalAmount } = orderResult;

      // Create Razorpay order
      const razorpayResponse = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount,
          receipt: orderNumber,
          notes: {
            orderNumber,
            customerName,
            phone,
          },
        }),
      });

      const razorpayData = await razorpayResponse.json();

      if (!razorpayData.success) {
        alert(razorpayData.error || 'Failed to initialize payment');
        return;
      }

      // Production mode: Use real Razorpay
      // Initialize Razorpay checkout
      if (!razorpayData.keyId) {
        alert('Razorpay key is missing. Please configure NEXT_PUBLIC_RAZORPAY_KEY_ID.');
        return;
      }

      const options = {
        key: razorpayData.keyId,
        amount: razorpayData.amount,
        currency: razorpayData.currency,
        name: 'Protechtur',
        description: `Order #${orderNumber}`,
        order_id: razorpayData.orderId,
        handler: async function (response: any) {
          // Verify payment
          const verifyResponse = await fetch('/api/razorpay/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              order_number: orderNumber,
            }),
          });

          const verifyData = await verifyResponse.json();

          if (verifyData.success) {
            // Show success message with tracking info for guest orders
            const token = localStorage.getItem('lastGuestOrderToken');
            if (!isLoggedIn && token) {
              alert(`Payment successful. Order placed.\n\nTracking token: ${token}\n\nCheck your email for order details and tracking link.\n\nYou can track your order at:\n/guest-track-order`);
              // Redirect to tracking page
              router.push(`/guest-track-order?token=${token}`);
            } else {
              alert('Payment successful! Order placed.');
              router.push('/');
            }
            localStorage.removeItem('cart');
            localStorage.removeItem('cartCheckout');
            localStorage.removeItem('lastGuestOrderToken');
          } else {
            alert('Payment verification failed');
          }
        },
        prefill: {
          name: customerName,
          email: email,
          contact: phone,
        },
        theme: {
          color: '#e63946',
        },
        modal: {
          ondismiss: function() {
            console.log('Payment cancelled by user');
          }
        }
      };

      const razorpay = new (window as any).Razorpay(options);
      razorpay.open();
    } catch (error) {
      console.error('Razorpay error:', error);
      alert('Payment initialization failed. Please try again.');
    }
  };

  const handleCOD = async () => {
    // Guest checkout enabled - no login required
    const validation = validateForm();
    if (!validation.valid) {
      alert(validation.message);
      return;
    }

    if (!settings) {
      alert('Settings not loaded. Please try again.');
      return;
    }

    const productsTotal = getProductsTotal();
    const installationCost = withInstallation ? settings.installationCost : 0;
    const amcCost = (withAmc && amcMaterial && amcDuration)
      ? (settings.amcOptions[`${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions] || 0)
      : 0;
    const subtotalBeforeGST = calculateTotal();
    const extraCODAmount = settings.codAdvanceAmount;
    const taxableAmount = roundTo2(subtotalBeforeGST + extraCODAmount);
    const gstAmount = calculateGST(taxableAmount);
    const totalWithGST = roundTo2(taxableAmount + gstAmount);
    
    // Base amount includes: Product subtotal + COD extra + GST on both
    const baseAmount = totalWithGST;
    const advancePayment = calculateCODAdvancePayment();
    const remainingAmount = roundTo2(baseAmount - advancePayment);

    // Build detailed breakdown message
    let confirmMessage = 
      `--------------------------------\n` +
      `CASH ON DELIVERY (COD) DETAILS\n` +
      `--------------------------------\n\n` +
      `Product Total: RS ${productsTotal.toLocaleString()}\n`;
    
    if (installationCost > 0) {
      confirmMessage += `Installation Charges: RS ${installationCost.toLocaleString()}\n`;
    }
    
    if (amcCost > 0) {
      confirmMessage += `AMC Charges: RS ${amcCost.toLocaleString()}\n`;
    }
    
    confirmMessage +=
      `GST (18% on product + COD): RS ${gstAmount.toLocaleString()}\n` +
      `Total Amount (Incl. GST): RS ${totalWithGST.toLocaleString()}\n` +
      `Extra COD Charges: RS ${extraCODAmount.toLocaleString()}\n` +
      `--------------------------------\n` +
      `Base Amount: RS ${baseAmount.toLocaleString()}\n\n` +
      `ADVANCE PAYMENT REQUIRED:\n` +
      `You must pay ${settings.codPercentage}% of base amount\n` +
      `= RS ${advancePayment.toLocaleString()} via Razorpay NOW\n\n` +
      `Pay on Delivery: RS ${remainingAmount.toLocaleString()}\n\n` +
      `--------------------------------\n` +
      `Click OK to proceed with payment`;

    if (!confirm(confirmMessage)) {
      return;
    }

    // Create order in database first
    const orderResult = await submitOrder('cod');
    if (orderResult) {
      // Show COD advance payment dialog
      setPendingOrderNumber(orderResult.orderNumber);
      setShowCODDialog(true);
    }
  };

  const handleCODPaymentSuccess = () => {
    setShowCODDialog(false);
    
    // Show tracking info for guest orders
    const token = localStorage.getItem('lastGuestOrderToken');
    if (!isLoggedIn && token) {
      alert(`COD advance payment successful.\n\nYour order is confirmed.\n\nTracking token: ${token}\n\nCheck your email for order details and tracking link.\n\nPay the remaining amount on delivery.\n\nTrack your order at:\n/guest-track-order`);
      localStorage.removeItem('cart');
      localStorage.removeItem('cartCheckout');
      localStorage.removeItem('lastGuestOrderToken');
      // Redirect to tracking page
      router.push(`/guest-track-order?token=${token}`);
    } else {
      alert('COD advance payment successful! Your order is confirmed. Pay the remaining amount on delivery.');
      localStorage.removeItem('cart');
      localStorage.removeItem('cartCheckout');
      router.push('/');
    }
  };

  const submitOrder = async (paymentMethod: 'razorpay' | 'cod') => {
    try {
      // Use guest checkout API for non-logged-in users, regular orders API for logged-in users
      const isGuest = !isLoggedIn;
      const apiEndpoint = isGuest ? '/api/guest-checkout' : '/api/orders';
      
      console.log('🔍 Submitting order...');
      console.log('   Is Guest:', isGuest);
      console.log('   API Endpoint:', apiEndpoint);
      console.log('   Payment Method:', paymentMethod);
      
      let orderData: any;
      
      if (isGuest) {
        // Guest checkout data structure
        const subtotalBeforeGST = calculateTotal();
        const codExtra = paymentMethod === 'cod' ? (settings?.codAdvanceAmount ?? 0) : 0;
        const taxableAmount = roundTo2(subtotalBeforeGST + codExtra);
        const taxAmount = calculateGST(taxableAmount);
        const finalTotalAmount = roundTo2(taxableAmount + taxAmount);

        orderData = {
          customerName,
          customerPhone: phone,
          customerEmail: email,
          installationAddress: address,
          pincode: pinCode,
          city,
          state,
          district,
          latitude,
          longitude,
          gstNumber,
          orderType: 'product',
          products: cartItems,
          productName: cartItems.length === 1 ? cartItems[0].name : `${cartItems.length} Products`,
          productPrice: getProductsTotal() / (cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0)),
          quantity: cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
          subtotal: subtotalBeforeGST,
          includesInstallation: withInstallation,
          installationCharges: withInstallation ? settings?.installationCost : 0,
          includesAmc: withAmc,
          amcCharges: withAmc && settings && amcMaterial && amcDuration ? (settings.amcOptions[`${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions] || 0) : 0,
          taxAmount,
          codAdvanceAmount: codExtra,
          totalAmount: finalTotalAmount,
          paymentMethod,
        };
        console.log('📦 Guest order data:', orderData);
      } else {
        // Registered user data structure (with referrals/rewards)
        const subtotalBeforeGST = calculateTotal();
        const codExtra = paymentMethod === 'cod' ? (settings?.codAdvanceAmount ?? 0) : 0;
        const taxableAmount = roundTo2(subtotalBeforeGST + codExtra);
        const taxAmount = calculateGST(taxableAmount);
        const finalTotalAmount = roundTo2(taxableAmount + taxAmount);

        orderData = {
          customerName,
          email,
          phone,
          address,
          city,
          state,
          district,
          pinCode,
          landmark,
          latitude,
          longitude,
          gstNumber,
          products: cartItems,
          productsTotal: getProductsTotal(),
          withInstallation,
          installationCost: withInstallation ? settings?.installationCost : 0,
          withAmc,
          amcDetails: withAmc && amcMaterial && amcDuration ? { material: amcMaterial, duration: amcDuration } : null,
          amcCost: withAmc && settings && amcMaterial && amcDuration ? (settings.amcOptions[`${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions] || 0) : 0,
          taxAmount,
          totalAmount: finalTotalAmount,
          paymentMethod,
          status: 'pending',
          referralCode: referralValidated ? referralCode : null,
          referralDiscount: referralValidated ? referralDiscount : 0,
          pointsRedeemed: pointsDiscount
        };
        console.log('📦 Registered user order data:', orderData);
      }

      console.log('🚀 Sending request to:', apiEndpoint);
      
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData),
      });

      console.log('📡 Response status:', response.status);
      
      const result = await response.json();
      console.log('📥 Response data:', result);

      if (response.ok && result.success) {
        if (isGuest && result.order) {
          // Guest checkout response structure
          const orderNumber = result.order.orderNumber;
          const totalAmount = result.order.totalAmount;
          const orderToken = result.order.orderToken;
          
          // Store tracking token for easy access
          if (orderToken) {
            localStorage.setItem('lastGuestOrderToken', orderToken);
          }
          
          // Show success message with tracking info for guests
          if (paymentMethod === 'cod') {
            console.log('✅ Guest Order Created:', orderNumber);
            console.log('🔑 Tracking Token:', orderToken);
          }
          
          return {
            orderNumber,
            totalAmount,
            orderToken,
          };
        } else if (result.order) {
          // Registered user response structure
          return {
            orderNumber: result.order.order_number,
            totalAmount: result.order.total_amount,
          };
        }
      } else {
        console.error('❌ Order failed:', result);
        alert(result.message || result.error || 'Failed to place order. Please try again.');
        return null;
      }
    } catch (error) {
      console.error('❌ Error submitting order:', error);
      alert('Error placing order. Please try again.');
      return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#e63946] mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      
      <main className="flex-1 pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-4xl">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-slate-600 mb-6">
            <button onClick={() => router.back()} className="hover:text-[#e63946]">Products</button>
            <ChevronRight className="w-4 h-4" />
            <span className="text-slate-900 font-medium">Configure Purchase</span>
          </div>

          {/* Product Info */}
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <div className="flex items-start gap-4 mb-4">
              <ShoppingCart className="w-8 h-8 text-[#e63946]" />
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                  {cartItems.length > 1 ? `${cartItems.length} Products` : cartItems[0]?.name || 'Product'}
                </h1>
              </div>
            </div>
            
            {/* Product List */}
            <div className="space-y-3 border-t pt-4">
              {cartItems.map((item, index) => (
                <div key={`${item.id}-${index}`} className="flex justify-between items-center py-2 border-b border-slate-100 last:border-0">
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">{item.name}</p>
                    {getProductCode(item) && <p className="text-xs text-slate-500">Product ID: {getProductCode(item)}</p>}
                    {item.category && (
                      <p className="text-sm text-slate-500">{item.category}</p>
                    )}
                    <div className="mt-2 inline-flex items-center rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => updateItemQuantity(item.id, item.category, (item.quantity || 1) - 1)}
                        className="p-1.5 hover:bg-slate-100"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="min-w-8 text-center text-sm font-semibold text-slate-900">{item.quantity || 1}</span>
                      <button
                        type="button"
                        onClick={() => updateItemQuantity(item.id, item.category, (item.quantity || 1) + 1)}
                        className="p-1.5 hover:bg-slate-100"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold text-[#e63946]">
                      RS {item.price.toLocaleString()}
                    </p>
                    {item.quantity && item.quantity > 1 && (
                      <p className="text-xs text-slate-500">
                        RS {(item.price * item.quantity).toLocaleString()} total
                      </p>
                    )}
                  </div>
                </div>
              ))}
              
              <div className="flex justify-between items-center pt-3 border-t-2 border-slate-200">
                <p className="font-bold text-slate-900">Products Total ({getTotalItems()} items)</p>
                <p className="text-xl font-bold text-[#e63946]">
                  RS {getProductsTotal().toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Installation Option */}
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <Package className="w-6 h-6 text-[#e63946]" />
              <h2 className="text-xl font-bold text-slate-900">Installation Service</h2>
            </div>
            
            <label className="flex items-start gap-3 p-4 border-2 border-slate-200 rounded-lg hover:border-[#e63946] cursor-pointer transition-colors">
              <Checkbox
                checked={withInstallation}
                onCheckedChange={(checked) => setWithInstallation(checked as boolean)}
                className="mt-1"
              />
              <div className="flex-1">
                <p className="font-semibold text-slate-900 mb-1">
                  With Installation
                </p>
                <p className="text-sm text-slate-600 mb-2">
                  Professional installation service by certified technicians
                </p>
                <p className="text-lg font-bold text-[#e63946]">
                  RS {settings?.installationCost.toLocaleString()}
                </p>
              </div>
            </label>
          </div>

          {/* AMC Options */}
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <label className="flex items-start gap-3 p-4 border-2 border-slate-200 rounded-lg cursor-pointer hover:border-[#e63946] transition-colors">
              <Checkbox
                checked={withAmc}
                onCheckedChange={(checked) => {
                  console.log('AMC checkbox clicked:', checked);
                  console.log('Current settings:', settings);
                  setWithAmc(checked as boolean);
                }}
                className="mt-1"
              />
              <div className="flex-1">
                <h2 className="text-xl font-bold text-slate-900 mb-1">
                  Annual Maintenance Contract (AMC) - Optional
                </h2>
                <p className="text-sm text-slate-600">
                  Get hassle-free maintenance for your CCTV system
                </p>
              </div>
            </label>

            {/* Nested AMC Options */}
            {withAmc && settings && (
              <div className="mt-4 ml-8 space-y-3">
                <h3 className="font-semibold text-slate-900 mb-2">Choose Material Option:</h3>
                
                {/* With Material */}
                <div className="space-y-2">
                  <label className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    amcMaterial === 'with' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                  }`}>
                    <Checkbox
                      checked={amcMaterial === 'with'}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setAmcMaterial('with');
                          setAmcDuration(null);
                        } else {
                          setAmcMaterial(null);
                          setAmcDuration(null);
                        }
                      }}
                      className="mt-0"
                    />
                    <span className="font-medium text-slate-900">With Material</span>
                  </label>
                  
                  {/* Year options appear only when With Material is checked */}
                  {amcMaterial === 'with' && (
                    <div className="ml-7 space-y-2 border-l-2 border-slate-200 pl-4">
                      <label className={`flex items-center justify-between p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        amcDuration === '1year' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={amcDuration === '1year'}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAmcDuration('1year');
                              } else {
                                setAmcDuration(null);
                              }
                            }}
                          />
                          <span className="text-slate-900 font-medium">For 1 Year</span>
                        </div>
                        <span className="font-semibold text-[#e63946]">
                          RS {settings.amcOptions.with_1year.toLocaleString()}/Camera
                        </span>
                      </label>
                      
                      <label className={`flex items-center justify-between p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        amcDuration === '2year' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={amcDuration === '2year'}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAmcDuration('2year');
                              } else {
                                setAmcDuration(null);
                              }
                            }}
                          />
                          <span className="text-slate-900 font-medium">For 2 Years</span>
                        </div>
                        <span className="font-semibold text-[#e63946]">
                          RS {settings.amcOptions.with_2year.toLocaleString()}/Camera
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Without Material */}
                <div className="space-y-2">
                  <label className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    amcMaterial === 'without' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                  }`}>
                    <Checkbox
                      checked={amcMaterial === 'without'}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setAmcMaterial('without');
                          setAmcDuration(null);
                        } else {
                          setAmcMaterial(null);
                          setAmcDuration(null);
                        }
                      }}
                      className="mt-0"
                    />
                    <span className="font-medium text-slate-900">Without Material</span>
                  </label>
                  
                  {/* Year options appear only when Without Material is checked */}
                  {amcMaterial === 'without' && (
                    <div className="ml-7 space-y-2 border-l-2 border-slate-200 pl-4">
                      <label className={`flex items-center justify-between p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        amcDuration === '1year' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={amcDuration === '1year'}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAmcDuration('1year');
                              } else {
                                setAmcDuration(null);
                              }
                            }}
                          />
                          <span className="text-slate-900 font-medium">For 1 Year</span>
                        </div>
                        <span className="font-semibold text-[#e63946]">
                          RS {settings.amcOptions.without_1year.toLocaleString()}/Camera
                        </span>
                      </label>
                      
                      <label className={`flex items-center justify-between p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        amcDuration === '2year' ? 'border-[#e63946] bg-red-50' : 'border-slate-200 hover:border-[#e63946]'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={amcDuration === '2year'}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAmcDuration('2year');
                              } else {
                                setAmcDuration(null);
                              }
                            }}
                          />
                          <span className="text-slate-900 font-medium">For 2 Years</span>
                        </div>
                        <span className="font-semibold text-[#e63946]">
                          RS {settings.amcOptions.without_2year.toLocaleString()}/Camera
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Total Summary */}
          <div className="bg-linear-to-r from-slate-800 to-slate-900 rounded-lg shadow-lg p-6 mb-6">
            <div className="space-y-3 text-white">
              <div className="flex justify-between text-sm">
                <span>Products Total ({getTotalItems()} {getTotalItems() === 1 ? 'item' : 'items'})</span>
                <span>RS {getProductsTotal().toLocaleString()}</span>
              </div>
              
              {withInstallation && (
                <div className="flex justify-between text-sm">
                  <span>Installation</span>
                  <span>RS {settings?.installationCost.toLocaleString()}</span>
                </div>
              )}
              
              {withAmc && settings && amcMaterial && amcDuration && (
                <div className="flex justify-between text-sm">
                  <span>AMC ({amcMaterial === 'with' ? 'With' : 'Without'} Material - {amcDuration === '1year' ? '1 Year' : '2 Years'})</span>
                  <span>
                    RS {(settings.amcOptions[`${amcMaterial}_${amcDuration}` as keyof typeof settings.amcOptions] || 0).toLocaleString()}
                  </span>
                </div>
              )}
              
              {referralValidated && referralDiscount > 0 && (
                <div className="flex justify-between text-sm text-green-400">
                  <span>Referral Discount</span>
                  <span>-RS {referralDiscount.toLocaleString()}</span>
                </div>
              )}
              
              {pointsDiscount > 0 && (
                <div className="flex justify-between text-sm text-green-400">
                  <span>Points Redeemed ({pointsToRedeem} points)</span>
                  <span>-RS {pointsDiscount.toLocaleString()}</span>
                </div>
              )}
              
              <div className="border-t border-white/20 pt-3 mt-3">
                <div className="flex justify-between text-sm mb-2">
                  <span>Subtotal (Before GST)</span>
                  <span>RS {calculateTotal().toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span>GST (18%)</span>
                  <span>RS {calculateGST(calculateTotal()).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xl font-bold">
                  <span>Total Amount (Incl. GST)</span>
                  <span>RS {calculateTotalWithGST().toLocaleString()}</span>
                </div>
                {settings && (
                  <div className="flex justify-between text-xs text-slate-300 mt-2">
                    <span>If COD selected: + RS {settings.codAdvanceAmount.toLocaleString()} extra COD charges</span>
                    <span>COD Total: RS {calculateCODTotalWithGST().toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Referral Code Section */}
          {isLoggedIn && (
            <div className="bg-linear-to-r from-purple-50 to-blue-50 rounded-lg shadow-sm p-6 mb-6 border-2 border-purple-200">
              <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center">
                <span className="text-2xl mr-2">🎁</span>
                Have a Referral Code?
              </h2>
              <p className="text-sm text-slate-600 mb-4">
                Enter your friend's referral code to get RS 50 off on your first order!
              </p>
              
              {!referralValidated ? (
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) => {
                      setReferralCode(e.target.value.toUpperCase());
                      setReferralError('');
                    }}
                    placeholder="Enter referral code (e.g., REF-XXXXXXXX)"
                    className="flex-1 px-4 py-2 border-2 border-purple-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent uppercase"
                    disabled={validatingReferral}
                  />
                  <Button
                    onClick={handleValidateReferral}
                    disabled={validatingReferral || !referralCode.trim()}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-6"
                  >
                    {validatingReferral ? 'Validating...' : 'Apply'}
                  </Button>
                </div>
              ) : (
                <div className="bg-green-100 border-2 border-green-400 rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">✅</span>
                    <div>
                      <p className="font-semibold text-green-800">Referral code applied!</p>
                      <p className="text-sm text-green-600">You're saving RS {referralDiscount}</p>
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      setReferralCode('');
                      setReferralValidated(false);
                      setReferralDiscount(0);
                    }}
                    variant="outline"
                    className="border-green-600 text-green-600 hover:bg-green-50"
                  >
                    Remove
                  </Button>
                </div>
              )}
              
              {referralError && (
                <p className="text-red-600 text-sm mt-2 flex items-center">
                  <span className="mr-1">❌</span> {referralError}
                </p>
              )}
            </div>
          )}

          {/* Points Redemption Section */}
          {isLoggedIn && availablePoints > 0 && (
            <div className="bg-linear-to-r from-yellow-50 to-orange-50 rounded-lg shadow-sm p-6 mb-6 border-2 border-yellow-300">
              <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center">
                <span className="text-2xl mr-2">💰</span>
                Redeem Reward Points
              </h2>
              <p className="text-sm text-slate-600 mb-4">
                You have <span className="font-bold text-orange-600">{availablePoints} points</span> available (1 point = RS 1 discount)
              </p>
              
              {pointsDiscount === 0 ? (
                <div className="flex gap-3">
                  <input
                    type="number"
                    value={pointsToRedeem || ''}
                    onChange={(e) => {
                      const value = parseInt(e.target.value) || 0;
                      setPointsToRedeem(Math.min(value, availablePoints));
                    }}
                    placeholder="Enter points to redeem"
                    min="0"
                    max={availablePoints}
                    className="flex-1 px-4 py-2 border-2 border-yellow-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                  />
                  <Button
                    onClick={handleApplyPoints}
                    disabled={!pointsToRedeem || pointsToRedeem <= 0}
                    className="bg-orange-600 hover:bg-orange-700 text-white px-6"
                  >
                    Redeem
                  </Button>
                </div>
              ) : (
                <div className="bg-green-100 border-2 border-green-400 rounded-lg p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">🎉</span>
                    <div>
                      <p className="font-semibold text-green-800">{pointsToRedeem} points redeemed!</p>
                      <p className="text-sm text-green-600">You're saving RS {pointsDiscount}</p>
                    </div>
                  </div>
                  <Button
                    onClick={handleRemovePoints}
                    variant="outline"
                    className="border-green-600 text-green-600 hover:bg-green-50"
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Customer Details Form */}
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Customer Details</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  PIN Code <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit PIN code"
                    className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent pr-10 ${
                      pincodeDetected ? 'border-green-400' : pincodeError ? 'border-red-400' : 'border-slate-300'
                    }`}
                    required
                  />
                  {pincodeLoading && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-[#e63946] border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                  {pincodeDetected && !pincodeLoading && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 text-base">✓</span>
                  )}
                </div>
                {pincodeDetected && !pincodeLoading && (
                  <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                    <span>✓</span> Location auto-detected
                  </p>
                )}
                {pincodeError && !pincodeLoading && (
                  <p className="text-xs text-red-500 mt-1">{pincodeError}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  GST Number (optional)
                </label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  placeholder="GSTIN or GST number"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Flat No, Street, Area"
                  rows={2}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Landmark
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near landmark (optional)"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                  City <span className="text-red-500">*</span>
                  {autoFilledFields.includes('city') && (
                    <span className="text-xs font-normal text-green-600 bg-green-50 border border-green-200 px-1.5 py-0.5 rounded-full">Auto-filled</span>
                  )}
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => { setCity(e.target.value); setAutoFilledFields(p => p.filter(f => f !== 'city')); }}
                  placeholder="Enter city"
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent ${
                    autoFilledFields.includes('city') ? 'border-green-400 bg-green-50' : 'border-slate-300'
                  }`}
                  required
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                  State <span className="text-red-500">*</span>
                  {autoFilledFields.includes('state') && (
                    <span className="text-xs font-normal text-green-600 bg-green-50 border border-green-200 px-1.5 py-0.5 rounded-full">Auto-filled</span>
                  )}
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => { setState(e.target.value); setAutoFilledFields(p => p.filter(f => f !== 'state')); }}
                  placeholder="Enter state"
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent ${
                    autoFilledFields.includes('state') ? 'border-green-400 bg-green-50' : 'border-slate-300'
                  }`}
                  required
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                  District <span className="text-red-500">*</span>
                  {autoFilledFields.includes('district') && (
                    <span className="text-xs font-normal text-green-600 bg-green-50 border border-green-200 px-1.5 py-0.5 rounded-full">Auto-filled</span>
                  )}
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => { setDistrict(e.target.value); setAutoFilledFields(p => p.filter(f => f !== 'district')); }}
                  placeholder="Enter district"
                  className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#e63946] focus:border-transparent ${
                    autoFilledFields.includes('district') ? 'border-green-400 bg-green-50' : 'border-slate-300'
                  }`}
                  required
                />
              </div>

              {/* Map location picker — customer drags the marker to set their exact location */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Pin Your Exact Location <span className="text-red-500">*</span>
                </label>
                <p className="text-xs text-slate-500 mb-3">
                  Drag the marker to your exact delivery location (you can also search or click on the map).
                  This helps us assign the nearest dealer to your order.
                </p>
                <LeafletLocationPicker
                  businessName=""
                  businessAddress={[address, landmark, city, district, state, pinCode].filter(Boolean).join(', ')}
                  latitude={latitude}
                  longitude={longitude}
                  onLocationChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                  isEditing={true}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <Button
              onClick={() => {
                if (isLoggedIn) {
                  handleCOD();
                } else {
                  setPendingPaymentMethod('cod');
                  setShowGuestPrompt(true);
                }
              }}
              variant="outline"
              className="flex-1 border-2 border-slate-700 hover:border-slate-900 text-slate-700 hover:bg-slate-50 text-lg py-6"
            >
              COD (Cash on Delivery)
            </Button>
            <Button
              onClick={() => {
                if (isLoggedIn) {
                  handleRazorpay();
                } else {
                  setPendingPaymentMethod('razorpay');
                  setShowGuestPrompt(true);
                }
              }}
              className="flex-1 bg-[#e63946] hover:bg-[#d62839] text-white text-lg py-6"
            >
              Pay with Razorpay
            </Button>
          </div>
        </div>
      </main>
      
      {/* COD Advance Payment Dialog */}
      <CODAdvanceDialog
        isOpen={showCODDialog}
        onClose={() => setShowCODDialog(false)}
        advanceAmount={calculateCODAdvancePayment()}
        orderNumber={pendingOrderNumber}
        customerName={customerName}
        phone={phone}
        totalAmount={calculateCODTotalWithGST()}
        onPaymentSuccess={handleCODPaymentSuccess}
      />

      {/* Guest Checkout Prompt */}
      {showGuestPrompt && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowGuestPrompt(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="bg-linear-to-r from-[#e63946] to-[#d62839] p-6 text-white text-center">
              <ShoppingCart className="w-10 h-10 mx-auto mb-2" />
              <h3 className="text-xl font-bold">How would you like to proceed?</h3>
              <p className="text-sm text-white/80 mt-1">Choose an option to continue with your order</p>
            </div>
            
            {/* Options */}
            <div className="p-6 space-y-4">
              {/* Login/Register Option */}
              <button
                onClick={() => {
                  setShowGuestPrompt(false);
                  setPendingPaymentMethod(null);
                  // Persist cart items to localStorage so they survive auth flow
                  localStorage.setItem('cart', JSON.stringify(cartItems));
                  localStorage.setItem('cartCheckout', JSON.stringify(cartItems));
                  setShowAuthModal(true);
                }}
                className="w-full flex items-center gap-4 p-4 border-2 border-[#e63946] rounded-xl hover:bg-red-50 transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-[#e63946]/10 flex items-center justify-center shrink-0 group-hover:bg-[#e63946]/20 transition-colors">
                  <LogIn className="w-6 h-6 text-[#e63946]" />
                </div>
                <div className="text-left flex-1">
                  <p className="font-bold text-slate-900">Login / Register</p>
                  <p className="text-sm text-slate-500">Track orders, earn rewards & get exclusive offers</p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#e63946] transition-colors" />
              </button>

              {/* Continue as Guest Option */}
              <button
                onClick={() => {
                  setShowGuestPrompt(false);
                  if (pendingPaymentMethod === 'cod') {
                    handleCOD();
                  } else if (pendingPaymentMethod === 'razorpay') {
                    handleRazorpay();
                  }
                  setPendingPaymentMethod(null);
                }}
                className="w-full flex items-center gap-4 p-4 border-2 border-slate-200 rounded-xl hover:bg-slate-50 transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
                  <UserCircle2 className="w-6 h-6 text-slate-600" />
                </div>
                <div className="text-left flex-1">
                  <p className="font-bold text-slate-900">Continue as Guest</p>
                  <p className="text-sm text-slate-500">Quick checkout without creating an account</p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-600 transition-colors" />
              </button>
            </div>

            {/* Cancel */}
            <div className="px-6 pb-6">
              <button
                onClick={() => { setShowGuestPrompt(false); setPendingPaymentMethod(null); }}
                className="w-full text-center text-sm text-slate-400 hover:text-slate-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Auth Modal */}
      <CustomerAuthModal
        isOpen={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          // Refresh login state if modal was dismissed after already logging in
          const token = localStorage.getItem('customerToken');
          if (token) {
            setIsLoggedIn(true);
          }
        }}
        prefillData={{
          fullName: customerName,
          email: email,
          phone: phone,
          address: address,
          pincode: pinCode,
        }}
        onAuthSuccess={() => {
          setShowAuthModal(false);
          const token = localStorage.getItem('customerToken');
          if (token) {
            setIsLoggedIn(true);
            // Sync current cart items to localStorage for the logged-in session
            localStorage.setItem('cart', JSON.stringify(cartItems));
            localStorage.setItem('cartCheckout', JSON.stringify(cartItems));
            // Hydrate customer profile (fills form from account) and fetch rewards
            const userEmail = localStorage.getItem('customerEmail');
            if (userEmail) {
              fetchAvailablePoints(userEmail);
              hydrateCustomerProfile(userEmail);
            }
          }
        }}
      />
      
      <Footer />
    </div>
  );
}

export default function BuyNowPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ShoppingCart className="w-12 h-12 animate-pulse mx-auto mb-4 text-[#e63946]" />
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    }>
      <BuyNowContent />
    </Suspense>
  );
}
