
export type TransactionType = 'income' | 'expense';

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export const DEFAULT_TAGS: Tag[] = [
  { id: '1', name: '必需品', color: '#3b82f6' },
  { id: '2', name: '冲动消费', color: '#ef4444' },
  { id: '3', name: '固定支出', color: '#6366f1' },
  { id: '4', name: '可报销', color: '#10b981' },
  { id: '5', name: '情绪价值', color: '#ec4899' },
  { id: '6', name: '工作相关', color: '#f59e0b' },
  { id: '7', name: '社交餐饮', color: '#8b5cf6' },
];

export interface Ledger {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Category {
  name: string;
  color: string;
  icon: string;
}

export interface PaymentAccount {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_ACCOUNTS: PaymentAccount[] = [
  { id: 'alipay', name: '支付宝', icon: '🟦', color: '#1677ff' },
  { id: 'wechat', name: '微信支付', icon: '🟩', color: '#07c160' },
  { id: 'bank', name: '银行卡', icon: '💳', color: '#2563eb' },
  { id: 'cash', name: '现金', icon: '💵', color: '#059669' },
  { id: 'credit', name: '信用卡', icon: '🏦', color: '#d97706' },
  { id: 'other', name: '其他', icon: '🪙', color: '#64748b' },
];

export interface Transaction {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string;
  type: TransactionType;
  ledgerId: string;
  account?: string;
  tags?: string[];
}

export interface Budget {
  category: string;
  limit: number;
}

export interface CategoryStats {
  name: string;
  value: number;
  color: string;
}

export interface QuickShortcut {
  id: string;
  title: string;
  icon: string;
  amount: number;
  type: TransactionType;
  category: string;
  description: string;
  ledgerId?: string;
  account?: string;
}

export interface ScreenshotParsedResult {
  amount: number;
  description: string;
  category: string;
  type: TransactionType;
  date: string;
  paymentMethod?: string;
}

export type AppTab = 'home' | 'add' | 'stats' | 'ai' | 'settings';

export interface Currency {
  code: string;
  symbol: string;
  name: string;
}

export const CURRENCIES: Currency[] = [
  { code: 'CNY', symbol: '¥', name: '人民币' },
  { code: 'USD', symbol: '$', name: '美元' },
  { code: 'EUR', symbol: '€', name: '欧元' },
  { code: 'JPY', symbol: '¥', name: '日元' },
  { code: 'GBP', symbol: '£', name: '英镑' },
];

export const INITIAL_CATEGORIES = {
  expense: [
    { name: 'Food', color: '#ef4444', icon: '🍴' },
    { name: 'Transport', color: '#f59e0b', icon: '🚗' },
    { name: 'Shopping', color: '#3b82f6', icon: '🛍️' },
    { name: 'Entertainment', color: '#8b5cf6', icon: '🎬' },
    { name: 'Health', color: '#10b981', icon: '🏥' },
    { name: 'Housing', color: '#6366f1', icon: '🏠' },
    { name: 'Other', color: '#94a3b8', icon: '📦' }
  ],
  income: [
    { name: 'Salary', color: '#22c55e', icon: '💰' },
    { name: 'Freelance', color: '#0ea5e9', icon: '💻' },
    { name: 'Investment', color: '#a855f7', icon: '📈' },
    { name: 'Gift', color: '#f43f5e', icon: '🎁' },
    { name: 'Other', color: '#94a3b8', icon: '🪙' }
  ]
};
