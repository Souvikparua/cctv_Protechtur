"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, X, UserCircle, Mail, Lock, Phone, User, MapPin, Eye, EyeOff } from "lucide-react"

interface CustomerAuthModalProps {
  isOpen: boolean
  onClose: () => void
  prefillData?: {
    fullName?: string
    email?: string
    phone?: string
    address?: string
    pincode?: string
  }
  onAuthSuccess?: () => void
}

export function CustomerAuthModal({ isOpen, onClose, prefillData, onAuthSuccess }: CustomerAuthModalProps) {
  const router = useRouter()
  const [isLogin, setIsLogin] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  
  // Password visibility state
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  
  // OTP state
  const [otpSent, setOtpSent] = useState(false)
  const [otpVerified, setOtpVerified] = useState(false)
  const [otp, setOtp] = useState("")
  const [sendingOTP, setSendingOTP] = useState(false)
  const [verifyingOTP, setVerifyingOTP] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    address: "",
    pincode: ""
  })

  // Countdown timer for OTP resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  // Pre-fill registration form with details from buy-now page
  useEffect(() => {
    if (!isLogin && isOpen && prefillData) {
      setFormData(prev => ({
        ...prev,
        fullName: prefillData.fullName || prev.fullName,
        email: prefillData.email || prev.email,
        phone: prefillData.phone || prev.phone,
        address: prefillData.address || prev.address,
        pincode: prefillData.pincode || prev.pincode,
      }))
    }
  }, [isLogin, isOpen])

  // Send OTP
  const handleSendOTP = async () => {
    if (!formData.email) {
      setError("Please enter email address first")
      return
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(formData.email)) {
      setError("Please enter a valid email address")
      return
    }

    setSendingOTP(true)
    setError("")
    setMessage("")

    try {
      const response = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email })
      })

      const result = await response.json()

      if (response.ok) {
        setOtpSent(true)
        setCountdown(60) // 60 seconds cooldown
        
        // Show dev OTP in message if in dev mode
        if (result.devMode && result.devOtp) {
          setMessage(`🧪 DEV MODE: Your OTP is ${result.devOtp}`)
        } else {
          setMessage(`OTP sent to ${formData.email}. Check your email inbox.`)
        }
      } else {
        setError(result.error || "Failed to send OTP")
      }
    } catch (err) {
      console.error('OTP send error:', err)
      setError("Failed to send OTP. Please check your connection and try again.")
    } finally {
      setSendingOTP(false)
    }
  }

  // Verify OTP
  const handleVerifyOTP = async () => {
    if (!otp) {
      setError("Please enter OTP")
      return
    }

    if (!/^[0-9]{6}$/.test(otp)) {
      setError("OTP must be 6 digits")
      return
    }

    setVerifyingOTP(true)
    setError("")
    setMessage("")

    try {
      const response = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email, otp })
      })

      const result = await response.json()

      if (response.ok) {
        setOtpVerified(true)
        setMessage("✅ Email verified! Complete your registration below.")
        setError("")
      } else {
        setError(result.error || "Invalid OTP")
        setOtp("") // Clear OTP field on error
      }
    } catch (err) {
      console.error('OTP verify error:', err)
      setError("Failed to verify OTP. Please try again.")
      setOtp("")
    } finally {
      setVerifyingOTP(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setMessage("")
    setIsLoading(true)

    // For registration, check OTP verification first
    if (!isLogin && !otpVerified) {
      setError("Please verify your email address first")
      setIsLoading(false)
      return
    }

    // Validation
    if (!isLogin && formData.password !== formData.confirmPassword) {
      setError("Passwords do not match")
      setIsLoading(false)
      return
    }

    if (!isLogin && formData.password.length < 6) {
      setError("Password must be at least 6 characters")
      setIsLoading(false)
      return
    }

    try {
      const endpoint = isLogin ? '/api/auth/customer/login' : '/api/auth/customer/register'
      
      console.log('Sending registration data:', {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        pincode: formData.pincode
      })
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      // Check if response is JSON
      const contentType = response.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Expected JSON response but got:', contentType)
        const text = await response.text()
        console.error('Response text (first 500 chars):', text.substring(0, 500))
        throw new Error('Server returned an invalid response. Please check if the server is running correctly.')
      }

      const result = await response.json()
      
      console.log('Registration response:', {
        status: response.status,
        ok: response.ok,
        result
      })

      if (response.ok) {
        if (isLogin) {
          // Store customer session
          localStorage.setItem('customerToken', result.token)
          localStorage.setItem('customerName', result.customer.full_name)
          localStorage.setItem('customerEmail', result.customer.email)
          localStorage.setItem('customerPhone', result.customer.phone || '')
          if (result.customer.address) {
            localStorage.setItem('customerAddress', result.customer.address)
          } else {
            localStorage.removeItem('customerAddress')
          }
          if (result.customer.pincode) {
            localStorage.setItem('customerPincode', result.customer.pincode)
          } else {
            localStorage.removeItem('customerPincode')
          }
          if (result.customer.city) {
            localStorage.setItem('customerCity', result.customer.city)
          } else {
            localStorage.removeItem('customerCity')
          }
          if (result.customer.landmark) {
            localStorage.setItem('customerLandmark', result.customer.landmark)
          } else {
            localStorage.removeItem('customerLandmark')
          }
          if (result.customer.district) {
            localStorage.setItem('customerDistrict', result.customer.district)
          } else {
            localStorage.removeItem('customerDistrict')
          }
          if (result.customer.state) {
            localStorage.setItem('customerState', result.customer.state)
          } else {
            localStorage.removeItem('customerState')
          }
          
          setMessage("Login successful! Welcome back!")

          setTimeout(() => {
            if (onAuthSuccess) {
              // Caller handles what happens next (e.g. stay on buy-now page)
              onAuthSuccess()
            } else {
              onClose()
              const redirectUrl = sessionStorage.getItem('redirectAfterLogin');
              if (redirectUrl) {
                sessionStorage.removeItem('redirectAfterLogin');
                window.location.href = redirectUrl;
              } else {
                window.location.href = "/";
              }
            }
          }, 500)
        } else {
          setMessage("Registration successful! You can now login.")
          
          // Switch to login after 2 seconds
          setTimeout(() => {
            setIsLogin(true)
            setFormData({
              fullName: "",
              email: formData.email,
              phone: "",
              password: "",
              confirmPassword: "",
              address: "",
              pincode: ""
            })
            setMessage("")
          }, 2000)
        }
      } else {
        const errorMsg = result.error || result.message || "Something went wrong"
        console.error(`${isLogin ? 'Login' : 'Registration'} failed:`, errorMsg, result.details)
        setError(errorMsg + (result.details ? ` (${result.details})` : ''))
      }
    } catch (err: any) {
      console.error(`${isLogin ? 'Login' : 'Registration'} error:`, err)
      setError("Connection error: " + (err.message || "Please try again."))
    } finally {
      setIsLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      address: "",
      pincode: ""
    })
    setError("")
    setMessage("")
    setOtpSent(false)
    setOtpVerified(false)
    setOtp("")
    setCountdown(0)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose} modal={true}>
      <DialogContent className="sm:max-w-125 max-h-[90vh] overflow-y-auto bg-white border border-slate-200 text-slate-900 z-100 shadow-2xl">
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground z-10"
        >
          <X className="h-4 w-4 text-slate-700" />
          <span className="sr-only">Close</span>
        </button>

        <DialogHeader>
          <DialogTitle className="text-center text-2xl font-bold text-slate-900 flex items-center justify-center gap-2">
            <UserCircle className="w-6 h-6 text-[#e63946]" />
            {isLogin ? "Customer Login" : "Create Account"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {isLogin ? "Login to your customer account" : "Create a new customer account"}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4">
          {error && (
            <div className="p-3 mb-4 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
              {error}
            </div>
          )}
          
          {message && (
            <div className="p-3 mb-4 bg-green-50 text-green-700 text-sm rounded-lg border border-green-200">
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Register Fields */}
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName" className="text-slate-700">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="fullName"
                    placeholder="Enter your full name"
                    required
                    value={formData.fullName}
                    onChange={e => setFormData({...formData, fullName: e.target.value})}
                    className="bg-white border-slate-300 pl-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-700">
                Email Address {!isLogin && otpVerified && <span className="text-green-600">✓ Verified</span>}
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="your.email@example.com"
                    required
                    value={formData.email}
                    onChange={e => {
                      setFormData({...formData, email: e.target.value})
                      // Reset OTP state if email changes during registration
                      if (!isLogin && otpSent && e.target.value !== formData.email) {
                        setOtpSent(false)
                        setOtpVerified(false)
                        setOtp("")
                      }
                    }}
                    disabled={!isLogin && otpVerified}
                    className="bg-white border-slate-300 pl-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                  />
                </div>
                {!isLogin && !otpVerified && (
                  <Button
                    type="button"
                    onClick={handleSendOTP}
                    disabled={sendingOTP || countdown > 0 || !formData.email}
                    className="bg-[#e63946] hover:bg-red-700 text-white whitespace-nowrap"
                  >
                    {sendingOTP ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : countdown > 0 ? (
                      `Wait ${countdown}s`
                    ) : otpSent ? (
                      'Resend OTP'
                    ) : (
                      'Send OTP'
                    )}
                  </Button>
                )}
              </div>
            </div>

            {/* OTP Input for Email Verification - Register Only */}
            {!isLogin && otpSent && !otpVerified && (
              <div className="space-y-2">
                <Label htmlFor="otp" className="text-slate-700">Enter Verification Code</Label>
                <div className="flex gap-2">
                  <Input
                    id="otp"
                    type="text"
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946] text-center text-lg tracking-widest"
                  />
                  <Button
                    type="button"
                    onClick={handleVerifyOTP}
                    disabled={verifyingOTP || otp.length !== 6}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {verifyingOTP ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      'Verify'
                    )}
                  </Button>
                </div>
                <p className="text-xs text-slate-500">
                  Check your email inbox for the verification code
                </p>
              </div>
            )}

            {/* Phone - Register Only (optional contact info) */}
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="phone" className="text-slate-700">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Enter 10-digit phone"
                    required
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                    className="bg-white border-slate-300 pl-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                  />
                </div>
              </div>
            )}

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-slate-700">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  required
                  value={formData.password}
                  onChange={e => setFormData({...formData, password: e.target.value})}
                  className="bg-white border-slate-300 pl-10 pr-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password - Register Only */}
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-slate-700">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    required
                    value={formData.confirmPassword}
                    onChange={e => setFormData({...formData, confirmPassword: e.target.value})}
                    className="bg-white border-slate-300 pl-10 pr-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Optional Fields - Register Only */}
            {!isLogin && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-slate-700">Address (Optional)</Label>
                  <Input
                    id="address"
                    placeholder="Enter your address"
                    value={formData.address}
                    onChange={e => setFormData({...formData, address: e.target.value})}
                    className="bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pincode" className="text-slate-700">Pincode (Optional)</Label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      id="pincode"
                      placeholder="Enter your pincode"
                      value={formData.pincode}
                      onChange={e => setFormData({...formData, pincode: e.target.value})}
                      className="bg-white border-slate-300 pl-10 text-slate-900 placeholder:text-slate-400 focus-visible:ring-[#e63946]"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isLoading || (!isLogin && !otpVerified)}
              className="w-full bg-[#e63946] hover:bg-red-700 text-white font-semibold py-6 text-base disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {isLogin ? "Logging in..." : "Creating account..."}
                </>
              ) : (
                isLogin ? "Login" : (otpVerified ? "Create Account" : "Verify Phone First")
              )}
            </Button>
          </form>

          {/* Toggle Login/Register */}
          <div className="mt-6 text-center">
            <button
              onClick={() => {
                setIsLogin(!isLogin)
                resetForm()
              }}
              className="text-sm text-slate-600 hover:text-[#e63946] transition-colors"
            >
              {isLogin ? (
                <>Don't have an account? <span className="font-semibold">Create one</span></>
              ) : (
                <>Already have an account? <span className="font-semibold">Login</span></>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
