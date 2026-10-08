declare module '@paystack/inline-js' {
  interface CheckoutOptions {
    key: string;
    email: string;
    amount: number;
    currency?: string;
    ref?: string;
    channels?: string[];
    label?: string;
    metadata?: Record<string, any>;
    onSuccess?: (transaction: { reference: string; trxref: string; [key: string]: any }) => void;
    onCancel?: () => void;
    onError?: (error: any) => void;
  }

  class PaystackPop {
    checkout(options: CheckoutOptions): void;
  }

  export default PaystackPop;
}
