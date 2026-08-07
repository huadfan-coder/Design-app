
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Transaction, AppTab, INITIAL_CATEGORIES, CURRENCIES, Currency, Budget, Ledger, Category, Tag, DEFAULT_TAGS } from './types';
import { TransactionCard } from './components/TransactionCard';
import { ScreenshotScanner } from './components/ScreenshotScanner';
import { ShortcutsManager } from './components/ShortcutsManager';
import { CalendarOverview } from './components/CalendarOverview';
import { analyzeSpending, smartCategorize, scanInvoice } from './services/geminiService';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';

const THEME_COLORS = [
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Violet', hex: '#8b5cf6' },
];

const PRESET_CAT_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#6366f1', '#f43f5e', '#ec4899', '#06b6d4', '#14b8a6', '#94a3b8'];

const DEFAULT_LEDGERS: Ledger[] = [
  { id: 'default', name: '默认账本', icon: '📖', color: '#4f46e5' },
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [statsPeriod, setStatsPeriod] = useState<'weekly' | 'monthly' | '3months' | 'annual'>('monthly');
  const [isGlobalStats, setIsGlobalStats] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit State
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  // Reminders State
  const [reminderEnabled, setReminderEnabled] = useState(() => localStorage.getItem('reminder_enabled') === 'true');
  const [showReminderBanner, setShowReminderBanner] = useState(false);

  // Ledgers State
  const [ledgers, setLedgers] = useState<Ledger[]>(() => {
    const saved = localStorage.getItem('ledgers');
    return saved ? JSON.parse(saved) : DEFAULT_LEDGERS;
  });
  const [activeLedgerId, setActiveLedgerId] = useState(() => localStorage.getItem('active_ledger_id') || 'default');

  // User Profile State
  const [userName, setUserName] = useState(() => localStorage.getItem('user_name') || '理财达人');
  const [userAvatar, setUserAvatar] = useState(() => localStorage.getItem('user_avatar') || '🦊');
  const [themeColor, setThemeColor] = useState(() => localStorage.getItem('theme_color') || '#4f46e5');

  // User Account & Auth State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = localStorage.getItem('is_logged_in');
    return saved !== null ? saved === 'true' : true;
  });
  const [userEmail, setUserEmail] = useState<string>(() => {
    return localStorage.getItem('user_email') || 'huadfan@gmail.com';
  });
  const [loginType, setLoginType] = useState<'email' | 'phone' | 'guest'>(() => {
    return (localStorage.getItem('login_type') as any) || 'email';
  });

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginTab, setLoginTab] = useState<'login' | 'register'>('login');
  const [loginInputEmail, setLoginInputEmail] = useState('');
  const [loginInputPassword, setLoginInputPassword] = useState('');
  const [loginInputName, setLoginInputName] = useState('');
  const [loginInputPhone, setLoginInputPhone] = useState('');

  useEffect(() => {
    localStorage.setItem('is_logged_in', isLoggedIn ? 'true' : 'false');
    localStorage.setItem('user_email', userEmail);
    localStorage.setItem('login_type', loginType);
  }, [isLoggedIn, userEmail, loginType]);

  const handleLogout = () => {
    if (confirm(`确定要退出当前账号 (${userEmail}) 吗？\n退出后将切换为游客模式，本地账单数据仍会保存在设备上。`)) {
      setIsLoggedIn(false);
      setLoginType('guest');
      setShowLoginModal(false);
      alert('👋 已退出登录，已切换至离线游客模式。');
    }
  };

  const handleQuickLogin = (email: string, name: string, avatar: string = '🦊', type: 'email' | 'phone' = 'email') => {
    setUserEmail(email);
    setUserName(name);
    setUserAvatar(avatar);
    setIsLoggedIn(true);
    setLoginType(type);
    setShowLoginModal(false);
    alert(`🎉 欢迎回来，${name}！已成功登录。`);
  };

  const handleFormSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginTab === 'login') {
      const emailOrPhone = loginInputEmail || loginInputPhone || 'huadfan@gmail.com';
      const defaultName = emailOrPhone.includes('@') ? emailOrPhone.split('@')[0] : '理财达人';
      handleQuickLogin(emailOrPhone, userName || defaultName, userAvatar || '🦊', emailOrPhone.includes('@') ? 'email' : 'phone');
    } else {
      const emailOrPhone = loginInputEmail || loginInputPhone || 'new_user@smartspend.app';
      const name = loginInputName || '新用户';
      handleQuickLogin(emailOrPhone, name, userAvatar || '🦊', 'email');
    }
    setLoginInputEmail('');
    setLoginInputPassword('');
    setLoginInputName('');
    setLoginInputPhone('');
  };

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('transactions');
    const parsed: Transaction[] = saved ? JSON.parse(saved) : [];
    return parsed.map(t => ({ ...t, ledgerId: t.ledgerId || 'default' }));
  });
  
  const [currencyCode, setCurrencyCode] = useState<string>(() => {
    return localStorage.getItem('preferredCurrency') || 'CNY';
  });

  const [budgets, setBudgets] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('budgets');
    return saved ? JSON.parse(saved) : {};
  });

  // Category State
  const [expenseCategories, setExpenseCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('custom_expense_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES.expense;
  });

  const [incomeCategories, setIncomeCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('custom_income_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES.income;
  });

  // Tag State
  const [tags, setTags] = useState<Tag[]>(() => {
    const saved = localStorage.getItem('custom_tags');
    return saved ? JSON.parse(saved) : DEFAULT_TAGS;
  });
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#3b82f6');

  const [aiInsight, setAiInsight] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'current' | 'all'>('current');
  const [searchTypeFilter, setSearchTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('');

  // Bookkeeping Add Mode State: 'manual' | 'screenshot' | 'shortcuts' | 'voice'
  const [addMode, setAddMode] = useState<'manual' | 'screenshot' | 'shortcuts' | 'voice'>('manual');

  // URL Query Parameters Auto-Parsing for iOS Shortcuts & Webhook Trigger
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const amt = params.get('amount');
    const description = params.get('desc') || params.get('description');
    const cat = params.get('category');
    const transactionType = params.get('type') as 'income' | 'expense';
    const targetLedger = params.get('ledger') || activeLedgerId;

    if (action === 'add' && amt && !isNaN(Number(amt))) {
      const numAmt = parseFloat(amt);
      const newTx: Transaction = {
        id: Date.now().toString(),
        amount: numAmt,
        description: description || '快捷指令记账',
        category: cat || 'Other',
        type: transactionType || 'expense',
        date: new Date().toISOString(),
        ledgerId: targetLedger
      };

      setTransactions(prev => [newTx, ...prev]);
      alert(`⚡ 快捷指令已自动添加账单：${description || '快捷账单'} ${selectedCurrency.symbol}${numAmt.toFixed(2)}`);
      
      // Clean query parameters from URL bar
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Form states (Add)
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('Other');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [smartInput, setSmartInput] = useState('');
  
  // Settings Collapsible Sections State
  const [openSettingsSections, setOpenSettingsSections] = useState<Record<string, boolean>>({});
  const [showPwaGuideModal, setShowPwaGuideModal] = useState(false);

  const toggleSettingSection = (key: string) => {
    setOpenSettingsSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // New Category Form state
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('📦');
  const [newCatColor, setNewCatColor] = useState(PRESET_CAT_COLORS[0]);
  const [manageCatType, setManageCatType] = useState<'income' | 'expense'>('expense');
  const [editingCatState, setEditingCatState] = useState<{
    originalName: string;
    name: string;
    icon: string;
    color: string;
    catType: 'income' | 'expense';
  } | null>(null);

  // New Ledger Form state
  const [newLedgerName, setNewLedgerName] = useState('');
  const [newLedgerIcon, setNewLedgerIcon] = useState('📓');
  const [newLedgerColor, setNewLedgerColor] = useState('#6366f1');

  // Persistence Effects
  useEffect(() => localStorage.setItem('ledgers', JSON.stringify(ledgers)), [ledgers]);
  useEffect(() => localStorage.setItem('active_ledger_id', activeLedgerId), [activeLedgerId]);
  useEffect(() => localStorage.setItem('transactions', JSON.stringify(transactions)), [transactions]);
  useEffect(() => localStorage.setItem('preferredCurrency', currencyCode), [currencyCode]);
  useEffect(() => localStorage.setItem('budgets', JSON.stringify(budgets)), [budgets]);
  useEffect(() => localStorage.setItem('custom_expense_categories', JSON.stringify(expenseCategories)), [expenseCategories]);
  useEffect(() => localStorage.setItem('custom_income_categories', JSON.stringify(incomeCategories)), [incomeCategories]);
  useEffect(() => localStorage.setItem('custom_tags', JSON.stringify(tags)), [tags]);
  useEffect(() => localStorage.setItem('user_name', userName), [userName]);
  useEffect(() => localStorage.setItem('user_avatar', userAvatar), [userAvatar]);
  useEffect(() => localStorage.setItem('theme_color', themeColor), [themeColor]);
  useEffect(() => localStorage.setItem('reminder_enabled', String(reminderEnabled)), [reminderEnabled]);

  // Reminder Logic
  useEffect(() => {
    if (reminderEnabled) {
      const today = new Date().toISOString().split('T')[0];
      const hasTransactionToday = transactions.some(t => t.date.split('T')[0] === today);
      if (!hasTransactionToday) {
        setShowReminderBanner(true);
      }
    } else {
      setShowReminderBanner(false);
    }
  }, [transactions, reminderEnabled]);

  // --- Derived State ---
  const activeLedger = useMemo(() => ledgers.find(l => l.id === activeLedgerId) || ledgers[0], [ledgers, activeLedgerId]);

  const filteredByLedgerTransactions = useMemo(() => {
    return transactions.filter(t => t.ledgerId === activeLedgerId);
  }, [transactions, activeLedgerId]);

  const currentCategoriesList = useMemo(() => {
    return [...expenseCategories, ...incomeCategories];
  }, [expenseCategories, incomeCategories]);

  const selectedCurrency = useMemo(() => {
    return CURRENCIES.find(c => c.code === currencyCode) || CURRENCIES[0];
  }, [currencyCode]);

  const formatValue = (val: number) => {
    return `${selectedCurrency.symbol}${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const ledgerBalance = useMemo(() => {
    return filteredByLedgerTransactions.reduce((acc, t) => t.type === 'income' ? acc + t.amount : acc - t.amount, 0);
  }, [filteredByLedgerTransactions]);

  const activeLedgerMonthlyStats = useMemo(() => {
    const now = new Date();
    const curM = now.getMonth();
    const curY = now.getFullYear();

    let income = 0;
    let expense = 0;

    filteredByLedgerTransactions.forEach(t => {
      const d = new Date(t.date);
      if (d.getMonth() === curM && d.getFullYear() === curY) {
        if (t.type === 'income') {
          income += t.amount;
        } else if (t.type === 'expense') {
          expense += t.amount;
        }
      }
    });

    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [filteredByLedgerTransactions]);

  const currentBalance = useMemo(() => {
    const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
    return list.reduce((acc, t) => t.type === 'income' ? acc + t.amount : acc - t.amount, 0);
  }, [transactions, filteredByLedgerTransactions, isGlobalStats]);

  const filteredSearchTransactions = useMemo(() => {
    let sourceList = searchScope === 'all' ? transactions : filteredByLedgerTransactions;
    
    // Filter by type if selected
    if (searchTypeFilter !== 'all') {
      sourceList = sourceList.filter(t => t.type === searchTypeFilter);
    }

    // Filter by category if selected
    if (selectedCategoryFilter) {
      sourceList = sourceList.filter(t => t.category === selectedCategoryFilter);
    }

    // Filter by tag if selected
    if (selectedTagFilter) {
      sourceList = sourceList.filter(t => t.tags && t.tags.includes(selectedTagFilter));
    }

    if (!searchQuery.trim()) {
      return [...sourceList].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    const query = searchQuery.trim().toLowerCase();
    
    return sourceList.filter(t => {
      // Description match
      const descMatch = (t.description || '').toLowerCase().includes(query);
      // Category match
      const catMatch = t.category.toLowerCase().includes(query);
      // Amount match (exact or partial string match)
      const amountStr = t.amount.toString();
      const formattedAmount = t.amount.toFixed(2);
      const amountMatch = amountStr.includes(query) || formattedAmount.includes(query);
      
      // Date match (e.g. 2026-08-05, 2026/08/05, 8月, etc.)
      const dateStr = t.date.split('T')[0];
      const dateObj = new Date(t.date);
      const localeDateStr = dateObj.toLocaleDateString();
      const monthYearStr = `${dateObj.getFullYear()}年${dateObj.getMonth() + 1}月`;
      const dateMatch = dateStr.includes(query) || localeDateStr.includes(query) || monthYearStr.includes(query);

      // Type match
      const typeText = t.type === 'expense' ? '支出' : '收入';
      const typeMatch = typeText.includes(query) || t.type.toLowerCase().includes(query);

      // Ledger match
      const ledgerName = ledgers.find(l => l.id === t.ledgerId)?.name.toLowerCase() || '';
      const ledgerMatch = ledgerName.includes(query);

      // Tag match
      const tagMatch = t.tags ? t.tags.some(tag => tag.toLowerCase().includes(query)) : false;

      return descMatch || catMatch || amountMatch || dateMatch || typeMatch || ledgerMatch || tagMatch;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, filteredByLedgerTransactions, searchQuery, searchScope, searchTypeFilter, selectedCategoryFilter, selectedTagFilter, ledgers]);

  const searchSummary = useMemo(() => {
    const isFiltered = searchQuery.trim() !== '' || searchTypeFilter !== 'all' || selectedCategoryFilter !== '' || selectedTagFilter !== '' || searchScope !== 'current';
    if (!isFiltered) return null;

    const totalExpense = filteredSearchTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalIncome = filteredSearchTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      count: filteredSearchTransactions.length,
      totalExpense,
      totalIncome,
      isFiltered
    };
  }, [filteredSearchTransactions, searchQuery, searchTypeFilter, selectedCategoryFilter, selectedTagFilter, searchScope]);

  const resetSearchFilters = () => {
    setSearchQuery('');
    setSearchTypeFilter('all');
    setSelectedCategoryFilter('');
    setSelectedTagFilter('');
    setSearchScope('current');
  };

  // --- Statistics Computing ---
  const periodFilteredTransactions = useMemo(() => {
    const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
    const now = new Date();

    return list.filter(t => {
      const d = new Date(t.date);

      if (statsPeriod === 'weekly') {
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay();
        const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Monday as start of week
        startOfWeek.setDate(diff);
        startOfWeek.setHours(0, 0, 0, 0);
        return d >= startOfWeek;
      }

      if (statsPeriod === 'monthly') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }

      if (statsPeriod === '3months') {
        const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        threeMonthsAgo.setHours(0, 0, 0, 0);
        return d >= threeMonthsAgo;
      }

      if (statsPeriod === 'annual') {
        return d.getFullYear() === now.getFullYear();
      }

      return true;
    });
  }, [transactions, filteredByLedgerTransactions, isGlobalStats, statsPeriod]);

  const periodSummary = useMemo(() => {
    const income = periodFilteredTransactions.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expense = periodFilteredTransactions.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    return {
      income,
      expense,
      balance: income - expense
    };
  }, [periodFilteredTransactions]);

  const stats = useMemo(() => {
    const expenseMap: Record<string, number> = {};
    const periodExpenses = periodFilteredTransactions.filter(t => t.type === 'expense');
    const total = periodExpenses.reduce((sum, t) => sum + t.amount, 0);

    periodExpenses.forEach(t => {
      expenseMap[t.category] = (expenseMap[t.category] || 0) + t.amount;
    });

    return expenseCategories
      .map(c => {
        const val = expenseMap[c.name] || 0;
        return {
          name: c.name,
          icon: c.icon || '📦',
          value: val,
          color: c.color,
          percent: total > 0 ? (val / total) * 100 : 0
        };
      })
      .filter(s => s.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [periodFilteredTransactions, expenseCategories]);

  const weeklyTrendData = useMemo(() => {
    if (statsPeriod !== 'weekly') return [];
    const map: Record<number, { name: string, 支出: number, 收入: number }> = {
      0: { name: '周一', 支出: 0, 收入: 0 },
      1: { name: '周二', 支出: 0, 收入: 0 },
      2: { name: '周三', 支出: 0, 收入: 0 },
      3: { name: '周四', 支出: 0, 收入: 0 },
      4: { name: '周五', 支出: 0, 收入: 0 },
      5: { name: '周六', 支出: 0, 收入: 0 },
      6: { name: '周日', 支出: 0, 收入: 0 }
    };

    periodFilteredTransactions.forEach(t => {
      const d = new Date(t.date);
      let dayIdx = d.getDay() - 1;
      if (dayIdx < 0) dayIdx = 6;
      if (t.type === 'expense') map[dayIdx].支出 += t.amount;
      else map[dayIdx].收入 += t.amount;
    });

    return Object.values(map);
  }, [periodFilteredTransactions, statsPeriod]);

  const threeMonthsTrendData = useMemo(() => {
    if (statsPeriod !== '3months') return [];
    const now = new Date();
    const result: { name: string, 支出: number, 收入: number }[] = [];

    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mName = `${d.getMonth() + 1}月`;
      let inc = 0;
      let exp = 0;

      const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
      list.forEach(t => {
        const td = new Date(t.date);
        if (td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth()) {
          if (t.type === 'income') inc += t.amount;
          else exp += t.amount;
        }
      });

      result.push({ name: mName, 支出: exp, 收入: inc });
    }

    return result;
  }, [transactions, filteredByLedgerTransactions, isGlobalStats, statsPeriod]);

  const monthlySpendingByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
    const now = new Date();
    list
      .filter(t => {
        const d = new Date(t.date);
        return t.type === 'expense' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .forEach(t => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return map;
  }, [transactions, filteredByLedgerTransactions, isGlobalStats]);

  const budgetComparisonData = useMemo(() => {
    return expenseCategories
      .filter(cat => budgets[cat.name] || monthlySpendingByCategory[cat.name])
      .map(cat => ({ name: cat.name, 已支出: monthlySpendingByCategory[cat.name] || 0, 预算: budgets[cat.name] || 0 }));
  }, [expenseCategories, budgets, monthlySpendingByCategory]);

  const annualData = useMemo(() => {
    const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
    const now = new Date();
    const currentYear = now.getFullYear();
    const yearTransactions = list.filter(t => new Date(t.date).getFullYear() === currentYear);
    const income = yearTransactions.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expense = yearTransactions.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    const monthlyTrend: Record<number, { name: string, 支出: number, 收入: number }> = {};
    const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    monthNames.forEach((name, i) => {
      monthlyTrend[i] = { name, 支出: 0, 收入: 0 };
    });
    yearTransactions.forEach(t => {
      const m = new Date(t.date).getMonth();
      if (t.type === 'expense') monthlyTrend[m].支出 += t.amount;
      else monthlyTrend[m].收入 += t.amount;
    });
    return { totalIncome: income, totalExpense: expense, monthlyTrend: Object.values(monthlyTrend) };
  }, [transactions, filteredByLedgerTransactions, isGlobalStats]);

  const crossLedgerSpending = useMemo(() => {
    if (!isGlobalStats) return [];
    const map: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
      const ledger = ledgers.find(l => l.id === t.ledgerId);
      const name = ledger?.name || '未知账本';
      map[name] = (map[name] || 0) + t.amount;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [transactions, ledgers, isGlobalStats]);

  // --- Handlers ---
  const handleScanInvoice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsAnalyzing(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      try {
        const result = await scanInvoice(base64);
        if (result.amount) setAmount(result.amount.toString());
        if (result.description) setDesc(result.description);
        if (result.date) setDate(result.date);
        setType(result.type || 'expense');
        
        const catExists = (result.type === 'income' ? incomeCategories : expenseCategories).some(c => c.name.toLowerCase() === (result.category || '').toLowerCase());
        setCategory(catExists ? result.category : 'Other');
      } catch (err) {
        console.error("Scan error:", err);
        alert("识别失败，请手动输入或重试。");
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddTransaction = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!amount || isNaN(Number(amount))) return;
    const newTransaction: Transaction = {
      id: Date.now().toString(),
      amount: parseFloat(amount),
      description: desc || category,
      category,
      type,
      date: new Date(date).toISOString(),
      ledgerId: activeLedgerId,
      tags: selectedTags,
    };
    setTransactions([newTransaction, ...transactions]);
    setAmount('');
    setDesc('');
    setSelectedTags([]);
    setDate(new Date().toISOString().split('T')[0]);
    setActiveTab('home');
    setShowReminderBanner(false);
  };

  const handleAddTransactionFromComponent = (txData: {
    amount: number;
    description: string;
    category: string;
    type: 'income' | 'expense';
    date: string;
    ledgerId: string;
    tags?: string[];
  }) => {
    const newTransaction: Transaction = {
      id: Date.now().toString(),
      amount: txData.amount,
      description: txData.description,
      category: txData.category,
      type: txData.type,
      date: new Date(txData.date).toISOString(),
      ledgerId: txData.ledgerId || activeLedgerId,
      tags: txData.tags || [],
    };
    setTransactions(prev => [newTransaction, ...prev]);
    setActiveTab('home');
    setShowReminderBanner(false);
  };

  const addTag = (nameArg?: string, colorArg?: string) => {
    const name = (nameArg || newTagName).trim();
    if (!name) {
      alert('请输入标签名称');
      return;
    }
    if (tags.some(t => t.name.toLowerCase() === name.toLowerCase())) {
      alert('已存在同名标签');
      return;
    }
    const newTag: Tag = {
      id: Date.now().toString(),
      name,
      color: colorArg || newTagColor || '#3b82f6',
    };
    setTags(prev => [...prev, newTag]);
    if (!nameArg) {
      setNewTagName('');
    }
  };

  const deleteTag = (id: string) => {
    const tag = tags.find(t => t.id === id);
    if (confirm(`确定要删除标签 "${tag?.name || ''}" 吗？`)) {
      setTags(prev => prev.filter(t => t.id !== id));
      if (selectedTagFilter === tag?.name) {
        setSelectedTagFilter('');
      }
    }
  };

  const handleUpdateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction) return;
    
    setTransactions(transactions.map(t => 
      t.id === editingTransaction.id ? editingTransaction : t
    ));
    setEditingTransaction(null);
  };

  const handleSmartInput = async () => {
    if (!smartInput) return;
    setIsAnalyzing(true);
    try {
      const result = await smartCategorize(smartInput);
      if (result.amount) setAmount(result.amount.toString());
      const categoriesToCheck = result.type === 'income' ? incomeCategories : expenseCategories;
      const catExists = categoriesToCheck.some(c => c.name.toLowerCase() === result.category.toLowerCase());
      setCategory(catExists ? result.category : 'Other');
      setType(result.type);
      setDesc(smartInput);
      setSmartInput('');
    } catch (e) {
      console.error("Smart input error:", e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('确认删除这条记录吗？')) {
      setTransactions(transactions.filter(t => t.id !== id));
      if (editingTransaction?.id === id) {
        setEditingTransaction(null);
      }
    }
  };

  const getInsights = async () => {
    setIsAnalyzing(true);
    const list = isGlobalStats ? transactions : filteredByLedgerTransactions;
    const text = await analyzeSpending(list);
    setAiInsight(text || '');
    setIsAnalyzing(false);
  };

  const updateBudget = (catName: string, limit: string) => {
    const val = parseFloat(limit);
    if (isNaN(val) || val <= 0) {
      const newBudgets = { ...budgets };
      delete newBudgets[catName];
      setBudgets(newBudgets);
    } else {
      setBudgets({ ...budgets, [catName]: val });
    }
  };

  const addCategory = () => {
    const trimmedName = newCatName.trim();
    if (!trimmedName) {
      alert('请输入分类名称');
      return;
    }
    const categoriesList = manageCatType === 'expense' ? expenseCategories : incomeCategories;
    if (categoriesList.some(c => c.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('已存在同名分类');
      return;
    }
    const newCat: Category = {
      name: trimmedName,
      color: newCatColor,
      icon: newCatIcon || (manageCatType === 'expense' ? '📦' : '🪙')
    };
    if (manageCatType === 'expense') setExpenseCategories([...expenseCategories, newCat]);
    else setIncomeCategories([...incomeCategories, newCat]);
    setNewCatName('');
  };

  const handleUpdateCategory = () => {
    if (!editingCatState) return;
    const { originalName, name, icon, color, catType } = editingCatState;
    const trimmedName = name.trim();
    if (!trimmedName) {
      alert('分类名称不能为空');
      return;
    }

    const list = catType === 'expense' ? expenseCategories : incomeCategories;
    if (trimmedName.toLowerCase() !== originalName.toLowerCase() && list.some(c => c.name.toLowerCase() === trimmedName.toLowerCase())) {
      alert('已存在同名分类');
      return;
    }

    const updatedCat: Category = {
      name: trimmedName,
      icon: icon || (catType === 'expense' ? '📦' : '🪙'),
      color
    };

    if (catType === 'expense') {
      setExpenseCategories(expenseCategories.map(c => c.name === originalName ? updatedCat : c));
    } else {
      setIncomeCategories(incomeCategories.map(c => c.name === originalName ? updatedCat : c));
    }

    // Migrate existing transaction records and budget records if name changed
    if (trimmedName !== originalName) {
      setTransactions(prev => prev.map(t => t.category === originalName ? { ...t, category: trimmedName } : t));
      setBudgets(prev => {
        if (prev[originalName] !== undefined) {
          const nextBudgets = { ...prev, [trimmedName]: prev[originalName] };
          delete nextBudgets[originalName];
          return nextBudgets;
        }
        return prev;
      });
      if (category === originalName) {
        setCategory(trimmedName);
      }
    }

    setEditingCatState(null);
  };

  const deleteCategory = (name: string, catType: 'income' | 'expense') => {
    if (name === 'Other') {
      alert('默认 "Other" 分类不能删除');
      return;
    }
    if (confirm(`确定要删除分类 "${name}" 吗？该分类下的历史记录将自动重置为 "Other" 分类。`)) {
      if (catType === 'expense') {
        setExpenseCategories(expenseCategories.filter(c => c.name !== name));
      } else {
        setIncomeCategories(incomeCategories.filter(c => c.name !== name));
      }
      setTransactions(prev => prev.map(t => t.category === name ? { ...t, category: 'Other' } : t));
      if (category === name) {
        setCategory('Other');
      }
      if (editingCatState?.originalName === name) {
        setEditingCatState(null);
      }
    }
  };

  const handleExportCSV = (scope: 'current' | 'all') => {
    const targetList = scope === 'current' ? filteredByLedgerTransactions : transactions;
    if (targetList.length === 0) {
      alert('当前没有可导出的交易数据');
      return;
    }

    const headers = ['ID', '日期', '所属账本', '类型', '分类', '标签', '金额', '货币', '备注', '支付方式'];
    
    const rows = targetList.map(t => {
      const ledgerName = ledgers.find(l => l.id === t.ledgerId)?.name || '未命名账本';
      const typeLabel = t.type === 'income' ? '收入' : '支出';
      const safeDesc = `"${(t.description || '').replace(/"/g, '""')}"`;
      const safeCategory = `"${t.category.replace(/"/g, '""')}"`;
      const safeTags = `"${(t.tags || []).join('; ').replace(/"/g, '""')}"`;
      const safeLedger = `"${ledgerName.replace(/"/g, '""')}"`;
      const payment = `"现金"`;

      return [
        t.id,
        t.date,
        safeLedger,
        typeLabel,
        safeCategory,
        safeTags,
        t.amount.toFixed(2),
        selectedCurrency.symbol,
        safeDesc,
        payment
      ].join(',');
    });

    const csvString = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    const scopeLabel = scope === 'current' ? activeLedger.name : '全部分类账本';
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('href', url);
    link.setAttribute('download', `账单数据_${scopeLabel}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        let content = event.target?.result as string;
        if (!content) return;
        
        if (content.charCodeAt(0) === 0xFEFF) {
          content = content.slice(1);
        }

        const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lines.length < 2) {
          alert('导入失败：文件内容为空或格式不正确');
          return;
        }

        const headers = parseCSVLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());
        
        const getIndex = (possibleNames: string[]) => {
          return headers.findIndex(h => possibleNames.some(name => h.toLowerCase().includes(name.toLowerCase())));
        };

        const idIdx = getIndex(['id', '序号', '编号']);
        const dateIdx = getIndex(['日期', '时间', 'date', 'time']);
        const ledgerIdx = getIndex(['账本', '所属账本', 'ledger']);
        const typeIdx = getIndex(['类型', '收/支', '收支', 'type']);
        const categoryIdx = getIndex(['分类', '类别', 'category']);
        const tagsIdx = getIndex(['标签', 'tag', 'tags']);
        const amountIdx = getIndex(['金额', '数值', 'amount', '数值(元)']);
        const descIdx = getIndex(['备注', '说明', '描述', '商品', '商户', 'note', 'description']);

        const importedTxList: Transaction[] = [];
        let skippedCount = 0;

        for (let i = 1; i < lines.length; i++) {
          const row = parseCSVLine(lines[i]).map(cell => cell.replace(/^"|"$/g, '').trim());
          if (row.length === 0 || (row.length === 1 && !row[0])) continue;

          const rawAmountStr = amountIdx !== -1 ? row[amountIdx] : '';
          const cleanAmountStr = rawAmountStr ? rawAmountStr.replace(/[^\d.-]/g, '') : '';
          const parsedAmount = parseFloat(cleanAmountStr);

          if (isNaN(parsedAmount) || parsedAmount === 0) {
            skippedCount++;
            continue;
          }

          const rawType = typeIdx !== -1 ? row[typeIdx] : '';
          let txType: 'income' | 'expense' = 'expense';
          if (rawType.includes('收') || rawType.toLowerCase().includes('income')) {
            txType = 'income';
          } else if (rawType.includes('支') || rawType.toLowerCase().includes('expense')) {
            txType = 'expense';
          }

          const rawDate = dateIdx !== -1 ? row[dateIdx] : '';
          let txDate = new Date().toISOString();
          if (rawDate) {
            const parsedD = new Date(rawDate.replace(/\//g, '-'));
            if (!isNaN(parsedD.getTime())) {
              txDate = parsedD.toISOString();
            }
          }

          const rawCat = categoryIdx !== -1 ? row[categoryIdx] : '';
          const txCategory = rawCat || 'Other';

          const rawDesc = descIdx !== -1 ? row[descIdx] : '';

          const rawLedgerName = ledgerIdx !== -1 ? row[ledgerIdx] : '';
          let matchedLedgerId = activeLedgerId;
          if (rawLedgerName) {
            const foundLedger = ledgers.find(l => l.name.trim().toLowerCase() === rawLedgerName.trim().toLowerCase());
            if (foundLedger) {
              matchedLedgerId = foundLedger.id;
            }
          }

          const rawTagsStr = tagsIdx !== -1 ? row[tagsIdx] : '';
          const txTags = rawTagsStr
            ? rawTagsStr.split(/[;,；, ]+/).filter(Boolean)
            : [];

          const rawId = idIdx !== -1 ? row[idIdx] : '';
          const txId = rawId || (Date.now() + i + Math.random()).toString();

          importedTxList.push({
            id: txId,
            amount: Math.abs(parsedAmount),
            category: txCategory,
            type: txType,
            date: txDate,
            description: rawDesc,
            ledgerId: matchedLedgerId,
            tags: txTags
          });
        }

        if (importedTxList.length === 0) {
          alert('未能识别到有效的账单记录，请检查 CSV 文件表头和数据内容。');
          return;
        }

        const existingIds = new Set(transactions.map(t => t.id));
        const newItems = importedTxList.filter(t => !existingIds.has(t.id));
        const updatedItems = importedTxList.filter(t => existingIds.has(t.id));

        if (confirm(`解析成功！共识别到 ${importedTxList.length} 笔交易：\n• 新增交易：${newItems.length} 笔\n• 重复/更新交易：${updatedItems.length} 笔\n${skippedCount > 0 ? `• 跳过无效格式：${skippedCount} 笔\n` : ''}\n点击“确定”将记录导入账本`)) {
          const updatedTxMap = new Map(transactions.map(t => [t.id, t]));
          importedTxList.forEach(item => updatedTxMap.set(item.id, item));
          setTransactions(Array.from(updatedTxMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
          alert(`🎉 成功导入 ${importedTxList.length} 笔账单记录！`);
        }

      } catch (err) {
        console.error('Import CSV error:', err);
        alert('解析 CSV 文件时出错，请确认文件编码和格式。');
      }
      
      e.target.value = '';
    };

    reader.readAsText(file);
  };

  const handleExportJSON = () => {
    const backupObj = {
      app: 'SmartSpend AI 智能记账',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      ledgers,
      activeLedgerId,
      transactions,
      expenseCategories,
      incomeCategories,
      tags,
      budgets,
      currencyCode,
      themeColor,
      userName,
      userAvatar,
      reminderEnabled
    };

    const jsonString = JSON.stringify(backupObj, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('href', url);
    link.setAttribute('download', `SmartSpend_全量数据备份_${dateStr}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        if (!content) return;

        const data = JSON.parse(content);
        if (!data || (typeof data !== 'object')) {
          alert('导入失败：无效的 JSON 格式文件');
          return;
        }

        const importedTx: Transaction[] = Array.isArray(data.transactions) ? data.transactions : [];
        const importedLedgers: Ledger[] = Array.isArray(data.ledgers) ? data.ledgers : [];
        const importedExpCat: Category[] = Array.isArray(data.expenseCategories) ? data.expenseCategories : [];
        const importedIncCat: Category[] = Array.isArray(data.incomeCategories) ? data.incomeCategories : [];
        const importedTags: Tag[] = Array.isArray(data.tags) ? data.tags : [];
        const importedBudgets: Record<string, number> = data.budgets && typeof data.budgets === 'object' ? data.budgets : {};

        if (importedTx.length === 0 && importedLedgers.length === 0 && importedExpCat.length === 0) {
          alert('导入失败：备份文件中未包含有效的账本、交易或分类数据。');
          return;
        }

        const summaryText = `识别到 JSON 全量备份数据：\n• 账本：${importedLedgers.length} 个\n• 账单记录：${importedTx.length} 笔\n• 分类：支出 ${importedExpCat.length} 个 / 收入 ${importedIncCat.length} 个\n• 标签：${importedTags.length} 个\n${data.exportedAt ? `• 备份时间：${new Date(data.exportedAt).toLocaleString()}\n` : ''}\n⚠️ 注意：确认导入将应用此备份中的账本、账单记录和偏好设置。是否继续？`;

        if (confirm(summaryText)) {
          if (importedLedgers.length > 0) setLedgers(importedLedgers);
          if (data.activeLedgerId) setActiveLedgerId(data.activeLedgerId);
          if (importedTx.length > 0) setTransactions(importedTx);
          if (importedExpCat.length > 0) setExpenseCategories(importedExpCat);
          if (importedIncCat.length > 0) setIncomeCategories(importedIncCat);
          if (importedTags.length > 0) setTags(importedTags);
          if (Object.keys(importedBudgets).length > 0) setBudgets(importedBudgets);
          if (data.currencyCode) setCurrencyCode(data.currencyCode);
          if (data.themeColor) setThemeColor(data.themeColor);
          if (data.userName) setUserName(data.userName);
          if (data.userAvatar) setUserAvatar(data.userAvatar);
          if (typeof data.reminderEnabled === 'boolean') setReminderEnabled(data.reminderEnabled);

          alert('🎉 全量 JSON 数据备份导入恢复成功！');
        }
      } catch (err) {
        console.error('JSON Import Error:', err);
        alert('解析 JSON 备份文件失败，请确认文件格式无误。');
      }

      e.target.value = '';
    };

    reader.readAsText(file);
  };

  const addLedger = () => {
    const trimmedName = newLedgerName.trim();
    if (!trimmedName) {
      alert('请输入账本名称');
      return;
    }
    const newLedger: Ledger = {
      id: Date.now().toString(),
      name: trimmedName,
      icon: newLedgerIcon || '📓',
      color: newLedgerColor || themeColor,
    };
    setLedgers([...ledgers, newLedger]);
    setNewLedgerName('');
    setActiveLedgerId(newLedger.id);
  };

  const deleteLedger = (id: string) => {
    if (ledgers.length <= 1) return alert('至少保留一个账本');
    if (confirm('删除账本将同时删除该账本下的所有交易记录！确定吗？')) {
      setTransactions(transactions.filter(t => t.ledgerId !== id));
      setLedgers(ledgers.filter(l => l.id !== id));
      if (activeLedgerId === id) setActiveLedgerId(ledgers[0].id);
    }
  };

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col pb-24 relative bg-slate-50">
      {/* Edit Modal */}
      {editingTransaction && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl p-6 animate-in slide-in-from-bottom duration-300">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-800">编辑交易</h3>
              <button onClick={() => setEditingTransaction(null)} className="p-2 text-slate-400 hover:text-slate-600">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <form onSubmit={handleUpdateTransaction} className="space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
                <button 
                  type="button" 
                  onClick={() => setEditingTransaction({...editingTransaction, type: 'expense'})}
                  className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all ${editingTransaction.type === 'expense' ? 'bg-white shadow-sm text-red-500' : 'text-slate-500'}`}
                >支出</button>
                <button 
                  type="button" 
                  onClick={() => setEditingTransaction({...editingTransaction, type: 'income'})}
                  className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all ${editingTransaction.type === 'income' ? 'bg-white shadow-sm text-emerald-500' : 'text-slate-500'}`}
                >收入</button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">金额</label>
                <div className="relative">
                  <span className="absolute left-0 bottom-2 text-2xl font-bold text-slate-300">{selectedCurrency.symbol}</span>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editingTransaction.amount} 
                    onChange={(e) => setEditingTransaction({...editingTransaction, amount: parseFloat(e.target.value) || 0})}
                    className="w-full text-2xl font-bold p-2 pl-8 border-b-2 outline-none bg-transparent"
                    style={{ borderBottomColor: themeColor }}
                    required 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">分类</label>
                <div className="flex flex-wrap gap-2 py-2">
                  {(editingTransaction.type === 'income' ? incomeCategories : expenseCategories).map(cat => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setEditingTransaction({...editingTransaction, category: cat.name})}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${editingTransaction.category === cat.name ? 'text-white shadow-md border-transparent' : 'bg-white border-slate-100 text-slate-600'}`}
                      style={{ backgroundColor: editingTransaction.category === cat.name ? cat.color : undefined }}
                    >
                      {cat.icon} {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">描述/备注</label>
                <input 
                  type="text" 
                  value={editingTransaction.description} 
                  onChange={(e) => setEditingTransaction({...editingTransaction, description: e.target.value})}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">日期</label>
                <input 
                  type="date" 
                  value={editingTransaction.date.split('T')[0]} 
                  onChange={(e) => setEditingTransaction({...editingTransaction, date: new Date(e.target.value).toISOString()})}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none"
                />
              </div>

              <button type="submit" className="w-full text-white p-4 rounded-2xl font-bold shadow-xl active:scale-95 transition-all mt-4" style={{ backgroundColor: themeColor }}>保存修改</button>
            </form>
          </div>
        </div>
      )}

      {/* Reminder Banner */}
      {showReminderBanner && activeTab !== 'add' && (
        <div className="bg-amber-100 border-b border-amber-200 px-6 py-2 flex items-center justify-between text-amber-800 text-xs font-bold animate-in slide-in-from-top duration-500">
          <div className="flex items-center space-x-2">
            <span className="text-sm">🔔</span>
            <span>今天还没记账哦，别忘了记录每一笔消费！</span>
          </div>
          <button onClick={() => setActiveTab('add')} className="underline">立即记账</button>
        </div>
      )}

      {/* Header */}
      <div 
        className="text-white p-5 rounded-b-3xl shadow-lg transition-all duration-500 sticky top-0 z-40"
        style={{ backgroundColor: activeLedger.color || themeColor }}
      >
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center space-x-2.5">
            <button
              onClick={() => setShowLoginModal(true)}
              className="relative group cursor-pointer text-left"
              title={isLoggedIn ? "账号中心 (已登录)" : "点击登录账号"}
            >
              <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-xl shadow-inner flex-shrink-0 relative">
                {isLoggedIn ? userAvatar : '👤'}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${
                    isLoggedIn ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              </div>
            </button>
            <div>
              <div className="flex items-center space-x-1.5">
                <p className="text-[10px] font-bold opacity-75 tracking-wider">
                  {isLoggedIn ? `你好, ${userName}` : '未登录 (离线游客)'}
                </p>
                <button
                  onClick={() => setShowLoginModal(true)}
                  className="text-[9px] bg-white/20 hover:bg-white/30 backdrop-blur-md px-1.5 py-0.5 rounded-full font-bold transition-all cursor-pointer"
                >
                  {isLoggedIn ? '账号中心' : '点击登录'}
                </button>
              </div>
              <h1 className="text-base font-bold flex items-center space-x-1.5">
                <span>{activeLedger.icon}</span>
                <span>{activeLedger.name}</span>
                {activeLedger.color && (
                  <span className="w-2 h-2 rounded-full bg-white/80 inline-block shadow-2xs" />
                )}
              </h1>
            </div>
          </div>
          <button 
            onClick={() => setActiveTab('settings')}
            className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-colors"
            title="设置"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            </svg>
          </button>
        </div>

        {/* Monthly Summary Box under Active Ledger (Only shown in 'home' / '账本' tab) */}
        {activeTab === 'home' && (
          <div className="mb-3 bg-black/15 backdrop-blur-xs p-3.5 rounded-2xl border border-white/10 shadow-inner animate-in fade-in">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium opacity-85">本月结余</span>
              <span className="text-[10px] opacity-70">累计总余额: {formatValue(ledgerBalance)}</span>
            </div>
            <div className="text-3xl font-extrabold mt-0.5 tracking-tight">
              {formatValue(activeLedgerMonthlyStats.balance)}
            </div>

            {/* New line (换行) displaying Monthly Income & Monthly Expense */}
            <div className="grid grid-cols-2 gap-3 mt-3 pt-2.5 border-t border-white/15 text-xs">
              <div className="flex items-center space-x-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-400/25 flex items-center justify-center text-emerald-200 font-bold text-xs flex-shrink-0">
                  ↓
                </div>
                <div className="truncate">
                  <span className="text-[10px] opacity-75 block leading-tight">本月收入</span>
                  <span className="font-bold text-sm tracking-tight text-emerald-200 truncate">
                    +{formatValue(activeLedgerMonthlyStats.income)}
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <div className="w-6 h-6 rounded-lg bg-rose-400/25 flex items-center justify-center text-rose-200 font-bold text-xs flex-shrink-0">
                  ↑
                </div>
                <div className="truncate">
                  <span className="text-[10px] opacity-75 block leading-tight">本月支出</span>
                  <span className="font-bold text-sm tracking-tight text-rose-200 truncate">
                    -{formatValue(activeLedgerMonthlyStats.expense)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Ledger Switcher */}
        <div className="flex space-x-3 overflow-x-auto pb-2 no-scrollbar">
          {ledgers.map(l => (
            <button
              key={l.id}
              onClick={() => setActiveLedgerId(l.id)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap transition-all text-xs font-bold ${activeLedgerId === l.id ? 'bg-white text-slate-900 scale-105 shadow-md' : 'bg-white/10 text-white/80'}`}
              style={{ color: activeLedgerId === l.id ? (l.color || themeColor) : undefined }}
            >
              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: l.color || '#fff' }} />
              <span>{l.icon}</span>
              <span>{l.name}</span>
            </button>
          ))}
          <button 
            onClick={() => setActiveTab('settings')}
            className="flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap bg-white/10 text-white/80 text-xs font-bold"
          >
            <span>+ 账本</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-5 overflow-y-auto">
        {activeTab === 'home' && (
          <div className="animate-in fade-in duration-300">
            {/* Quick Bookkeeping Actions Grid */}
            <div className="grid grid-cols-3 gap-2.5 mb-4">
              <button
                onClick={() => { setActiveTab('add'); setAddMode('screenshot'); }}
                className="bg-gradient-to-br from-indigo-50 to-indigo-100/60 hover:from-indigo-100 hover:to-indigo-200/80 border border-indigo-200/60 p-3 rounded-2xl flex flex-col items-center justify-center space-y-1 text-center transition-all active:scale-95 shadow-2xs"
              >
                <span className="text-xl">📸</span>
                <span className="text-xs font-bold text-indigo-950">截屏记账</span>
                <span className="text-[10px] text-indigo-600/80">识图/剪贴板</span>
              </button>

              <button
                onClick={() => { setActiveTab('add'); setAddMode('shortcuts'); }}
                className="bg-gradient-to-br from-amber-50 to-amber-100/60 hover:from-amber-100 hover:to-amber-200/80 border border-amber-200/60 p-3 rounded-2xl flex flex-col items-center justify-center space-y-1 text-center transition-all active:scale-95 shadow-2xs"
              >
                <span className="text-xl">⚡</span>
                <span className="text-xs font-bold text-amber-950">快捷指令</span>
                <span className="text-[10px] text-amber-700/80">一键预设/iOS</span>
              </button>

              <button
                onClick={() => { setActiveTab('add'); setAddMode('manual'); }}
                className="bg-gradient-to-br from-emerald-50 to-emerald-100/60 hover:from-emerald-100 hover:to-emerald-200/80 border border-emerald-200/60 p-3 rounded-2xl flex flex-col items-center justify-center space-y-1 text-center transition-all active:scale-95 shadow-2xs"
              >
                <span className="text-xl">✍️</span>
                <span className="text-xs font-bold text-emerald-950">常规记账</span>
                <span className="text-[10px] text-emerald-700/80">手动/一句话</span>
              </button>
            </div>

            {/* Search Box */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm mb-4 space-y-3">
              <div className="relative flex items-center">
                <span className="absolute left-3 text-slate-400">
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                  </svg>
                </span>
                <input
                  type="text"
                  className="w-full rounded-xl bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                  placeholder="搜索关键字、备注、分类、金额、日期..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {(searchQuery || selectedCategoryFilter || searchTypeFilter !== 'all' || searchScope !== 'current') && (
                  <button
                    onClick={resetSearchFilters}
                    className="absolute right-3 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors"
                    title="清空搜索"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Filters row: Search Scope & Type */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
                {/* Scope pill switch */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg">
                  <button
                    onClick={() => setSearchScope('current')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-all ${searchScope === 'current' ? 'bg-white shadow-sm font-bold' : 'text-slate-500'}`}
                    style={{ color: searchScope === 'current' ? themeColor : undefined }}
                  >
                    当前账本
                  </button>
                  <button
                    onClick={() => setSearchScope('all')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-all ${searchScope === 'all' ? 'bg-white shadow-sm font-bold' : 'text-slate-500'}`}
                    style={{ color: searchScope === 'all' ? themeColor : undefined }}
                  >
                    跨账本全查
                  </button>
                </div>

                {/* Type pills */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg">
                  <button
                    onClick={() => setSearchTypeFilter('all')}
                    className={`px-2 py-1 rounded-md font-medium transition-all ${searchTypeFilter === 'all' ? 'bg-white shadow-sm font-bold text-slate-800' : 'text-slate-500'}`}
                  >
                    全部
                  </button>
                  <button
                    onClick={() => setSearchTypeFilter('expense')}
                    className={`px-2 py-1 rounded-md font-medium transition-all ${searchTypeFilter === 'expense' ? 'bg-white shadow-sm font-bold text-red-500' : 'text-slate-500'}`}
                  >
                    支出
                  </button>
                  <button
                    onClick={() => setSearchTypeFilter('income')}
                    className={`px-2 py-1 rounded-md font-medium transition-all ${searchTypeFilter === 'income' ? 'bg-white shadow-sm font-bold text-emerald-500' : 'text-slate-500'}`}
                  >
                    收入
                  </button>
                </div>
              </div>

              {/* Quick Category Tag Chips */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 no-scrollbar text-xs">
                <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">快速分类:</span>
                {currentCategoriesList.slice(0, 8).map(cat => (
                  <button
                    key={cat.name}
                    onClick={() => setSelectedCategoryFilter(selectedCategoryFilter === cat.name ? '' : cat.name)}
                    className={`px-2.5 py-1 rounded-full whitespace-nowrap transition-all flex items-center space-x-1 ${
                      selectedCategoryFilter === cat.name 
                        ? 'text-white font-bold shadow-sm' 
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    style={{ backgroundColor: selectedCategoryFilter === cat.name ? cat.color : undefined }}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>

              {/* Quick Tag Chips */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pt-1 pb-0.5 no-scrollbar text-xs border-t border-slate-50">
                <span className="text-[10px] text-slate-400 whitespace-nowrap flex-shrink-0">快速标签:</span>
                {tags.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTagFilter(selectedTagFilter === t.name ? '' : t.name)}
                    className={`px-2.5 py-0.5 rounded-full whitespace-nowrap transition-all flex items-center space-x-1 ${
                      selectedTagFilter === t.name 
                        ? 'text-white font-bold shadow-sm' 
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    style={{ backgroundColor: selectedTagFilter === t.name ? t.color : undefined }}
                  >
                    <span>🏷️</span>
                    <span>{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Search Summary Banner */}
            {searchSummary?.isFiltered && (
              <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-xl mb-4 text-xs flex items-center justify-between animate-in fade-in">
                <div className="text-indigo-900 font-medium space-x-1.5">
                  <span>找到 <strong className="text-indigo-700">{searchSummary.count}</strong> 笔记录</span>
                  {searchSummary.totalExpense > 0 && (
                    <span className="text-red-600">· 支出 {formatValue(searchSummary.totalExpense)}</span>
                  )}
                  {searchSummary.totalIncome > 0 && (
                    <span className="text-emerald-600">· 收入 {formatValue(searchSummary.totalIncome)}</span>
                  )}
                </div>
                <button
                  onClick={resetSearchFilters}
                  className="text-indigo-600 font-bold hover:underline ml-2 whitespace-nowrap"
                >
                  重置筛选
                </button>
              </div>
            )}

            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-800">
                {searchSummary?.isFiltered ? '搜索结果' : '最近交易'}
              </h2>
              <button onClick={() => setActiveTab('stats')} className="text-xs font-medium transition-colors" style={{ color: themeColor }}>查看报表</button>
            </div>
            
            {filteredSearchTransactions.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-2xl border border-slate-100 p-6">
                <div className="bg-slate-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="font-bold text-slate-700 mb-1">未找到匹配的账单</h3>
                <p className="text-xs text-slate-400 mb-4">
                  {searchSummary?.isFiltered 
                    ? '尝试更换关键字、切换“跨账本全查”或取消分类筛选' 
                    : '还没有记录哦，点下方“+”开始记账吧'}
                </p>
                {searchSummary?.isFiltered && (
                  <button
                    onClick={resetSearchFilters}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm active:scale-95 transition-all"
                    style={{ backgroundColor: themeColor }}
                  >
                    重置搜索条件
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredSearchTransactions.map(t => {
                  const itemLedger = searchScope === 'all' ? ledgers.find(l => l.id === t.ledgerId) : undefined;
                  return (
                    <TransactionCard 
                      key={t.id} 
                      transaction={t} 
                      currencySymbol={selectedCurrency.symbol} 
                      categories={currentCategoriesList}
                      allTags={tags}
                      ledgerName={itemLedger?.name}
                      onDelete={handleDelete} 
                      onEdit={setEditingTransaction}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'add' && (
          <div className="animate-in slide-in-from-bottom duration-300 pb-10 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">记一笔到 {activeLedger.name}</h2>
            </div>
            
            {/* Bookkeeping Mode Tabs */}
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-200/70 rounded-2xl text-xs font-bold shadow-inner">
              <button
                type="button"
                onClick={() => setAddMode('manual')}
                className={`py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center space-y-0.5 ${addMode === 'manual' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'}`}
              >
                <span className="text-base">✍️</span>
                <span>常规记账</span>
              </button>
              <button
                type="button"
                onClick={() => setAddMode('screenshot')}
                className={`py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center space-y-0.5 ${addMode === 'screenshot' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'}`}
              >
                <span className="text-base">📸</span>
                <span>截屏记账</span>
              </button>
              <button
                type="button"
                onClick={() => setAddMode('shortcuts')}
                className={`py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center space-y-0.5 ${addMode === 'shortcuts' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'}`}
              >
                <span className="text-base">⚡</span>
                <span>快捷指令</span>
              </button>
              <button
                type="button"
                onClick={() => setAddMode('voice')}
                className={`py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center space-y-0.5 ${addMode === 'voice' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600'}`}
              >
                <span className="text-base">🗣️</span>
                <span>一句话</span>
              </button>
            </div>

            {/* MODE 1: SCREENSHOT OCR */}
            {addMode === 'screenshot' && (
              <ScreenshotScanner
                themeColor={themeColor}
                currencySymbol={selectedCurrency.symbol}
                categories={currentCategoriesList}
                ledgers={ledgers}
                activeLedgerId={activeLedgerId}
                onAddTransaction={handleAddTransactionFromComponent}
              />
            )}

            {/* MODE 2: SHORTCUTS & PRESET BUTTONS */}
            {addMode === 'shortcuts' && (
              <ShortcutsManager
                themeColor={themeColor}
                currencySymbol={selectedCurrency.symbol}
                categories={currentCategoriesList}
                ledgers={ledgers}
                activeLedgerId={activeLedgerId}
                onAddTransaction={handleAddTransactionFromComponent}
              />
            )}

            {/* MODE 3: SMART VOICE / NATURAL TEXT */}
            {addMode === 'voice' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 animate-in fade-in">
                <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
                  <span className="text-xl">🗣️</span>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">一句话自然语言记账</h3>
                    <p className="text-xs text-slate-400">说出或输入消费，Gemini AI 智能解析金额与分类</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={smartInput}
                      onChange={(e) => setSmartInput(e.target.value)}
                      placeholder="打车花了25.5元、打羽毛球80元..."
                      className="flex-1 p-3 rounded-xl text-xs border border-slate-200 focus:outline-none focus:ring-2"
                      style={{ '--tw-ring-color': themeColor } as any}
                    />
                    <button 
                      onClick={handleSmartInput} 
                      disabled={isAnalyzing || !smartInput.trim()}
                      className="text-white px-4 py-3 rounded-xl text-xs font-bold disabled:opacity-50 transition-all active:scale-95" 
                      style={{ backgroundColor: themeColor }}
                    >
                      {isAnalyzing ? '分析中...' : '解析 ⚡'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="text-slate-400 font-medium self-center">试一试:</span>
                    <button onClick={() => setSmartInput('下午喝喜茶花了28元')} className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600">"下午喝喜茶花了28元"</button>
                    <button onClick={() => setSmartInput('收到兼职稿费1200元')} className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600">"收到兼职稿费1200元"</button>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 4: MANUAL FORM */}
            {(addMode === 'manual' || addMode === 'voice') && (
              <form onSubmit={handleAddTransaction} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5 animate-in fade-in">
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button type="button" onClick={() => { setType('expense'); setCategory('Other'); }} className={`flex-1 py-2 rounded-lg font-bold transition-all ${type === 'expense' ? 'bg-white shadow-sm text-red-500' : 'text-slate-500'}`}>支出</button>
                  <button type="button" onClick={() => { setType('income'); setCategory('Other'); }} className={`flex-1 py-2 rounded-lg font-bold transition-all ${type === 'income' ? 'bg-white shadow-sm text-emerald-500' : 'text-slate-500'}`}>收入</button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">金额</label>
                  <div className="relative">
                    <span className="absolute left-0 bottom-2 text-4xl font-bold text-slate-300">{selectedCurrency.symbol}</span>
                    <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="w-full text-4xl font-bold p-2 pl-10 border-b-2 focus:border-transparent outline-none bg-transparent" style={{ borderBottomColor: amount ? themeColor : '#e2e8f0' }} required />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">日期</label>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full p-3 rounded-xl border border-slate-100 bg-white shadow-sm outline-none" required />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">分类</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(type === 'income' ? incomeCategories : expenseCategories).map(cat => (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setCategory(cat.name)}
                        className={`p-2 rounded-xl text-xs font-semibold transition-all border ${category === cat.name ? 'text-white shadow-lg border-transparent' : 'bg-white border-slate-100 text-slate-600'}`}
                        style={{ backgroundColor: category === cat.name ? cat.color : undefined }}
                      >
                        <div className="text-lg mb-1">{cat.icon}</div>
                        <div className="truncate">{cat.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">备注 (描述)</label>
                  <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="写点什么..." className="w-full p-3 rounded-xl border border-slate-100 bg-white shadow-sm outline-none" />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">选择标签 (可多选)</label>
                    <span className="text-[10px] text-slate-400">已选 {selectedTags.length} 个</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 rounded-2xl border border-slate-100 min-h-[44px]">
                    {tags.map(t => {
                      const isSelected = selectedTags.includes(t.name);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedTags(selectedTags.filter(name => name !== t.name));
                            } else {
                              setSelectedTags([...selectedTags, t.name]);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                            isSelected ? 'text-white shadow-sm scale-105' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                          }`}
                          style={{
                            backgroundColor: isSelected ? t.color : undefined
                          }}
                        >
                          <span>🏷️</span>
                          <span>{t.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" className="w-full text-white p-4 rounded-2xl font-bold shadow-xl active:scale-95 transition-all" style={{ backgroundColor: themeColor }}>保存交易</button>
              </form>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="animate-in fade-in duration-300 space-y-5 pb-6">
            {/* Header & Controls */}
            <div className="flex flex-col space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-800">统计分析</h2>
                {/* 4 Period Tabs: 每周 | 月度 | 近3月 | 年度 */}
                <div className="flex bg-slate-200/80 p-1 rounded-2xl text-xs font-bold overflow-x-auto no-scrollbar">
                  {[
                    { id: 'weekly', label: '每周' },
                    { id: 'monthly', label: '月度' },
                    { id: '3months', label: '近3月' },
                    { id: 'annual', label: '年度' },
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setStatsPeriod(p.id as any)}
                      className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap ${statsPeriod === p.id ? 'bg-white shadow-sm text-slate-800 font-extrabold' : 'text-slate-500 hover:text-slate-700'}`}
                      style={{ color: statsPeriod === p.id ? themeColor : undefined }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ledger Scope Toggle */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold self-start">
                <button onClick={() => setIsGlobalStats(false)} className={`px-3.5 py-1.5 rounded-lg transition-all ${!isGlobalStats ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`} style={{ color: !isGlobalStats ? themeColor : undefined }}>当前账本</button>
                <button onClick={() => setIsGlobalStats(true)} className={`px-3.5 py-1.5 rounded-lg transition-all ${isGlobalStats ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`} style={{ color: isGlobalStats ? themeColor : undefined }}>全局统计</button>
              </div>
            </div>

            {/* Period Summary Header Card */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-4 rounded-3xl shadow-md space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>
                  {statsPeriod === 'weekly' && '本周统计概览'}
                  {statsPeriod === 'monthly' && '本月统计概览'}
                  {statsPeriod === '3months' && '近3个月统计概览'}
                  {statsPeriod === 'annual' && '本年度统计概览'}
                </span>
                <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full">{isGlobalStats ? '全部账本' : activeLedger.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-white/5 p-2 rounded-2xl">
                  <span className="text-[10px] text-slate-400 block">总支出</span>
                  <span className="text-base font-extrabold text-rose-400 truncate block">{formatValue(periodSummary.expense)}</span>
                </div>
                <div className="bg-white/5 p-2 rounded-2xl">
                  <span className="text-[10px] text-slate-400 block">总收入</span>
                  <span className="text-base font-extrabold text-emerald-400 truncate block">{formatValue(periodSummary.income)}</span>
                </div>
                <div className="bg-white/5 p-2 rounded-2xl">
                  <span className="text-[10px] text-slate-400 block">结余</span>
                  <span className={`text-base font-extrabold truncate block ${periodSummary.balance >= 0 ? 'text-white' : 'text-amber-400'}`}>{formatValue(periodSummary.balance)}</span>
                </div>
              </div>
            </div>

            {/* Category Breakdown (Pie + List) */}
            <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 text-sm">
                  {statsPeriod === 'weekly' && '每周支出分类占比'}
                  {statsPeriod === 'monthly' && '月度支出分类占比'}
                  {statsPeriod === '3months' && '近3月支出分类占比'}
                  {statsPeriod === 'annual' && '年度支出分类占比'}
                </h3>
                <span className="text-xs text-slate-400 font-medium">{stats.length} 项分类</span>
              </div>

              {stats.length > 0 ? (
                <>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={stats} innerRadius={55} outerRadius={75} paddingAngle={4} dataKey="value">
                          {stats.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatValue(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Category Breakdown Progress Bars List */}
                  <div className="space-y-3 pt-2">
                    {stats.map(cat => (
                      <div key={cat.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-1.5 font-medium text-slate-700">
                            <span className="text-sm">{cat.icon}</span>
                            <span>{cat.name}</span>
                          </div>
                          <div className="flex items-center space-x-2 font-bold text-slate-800">
                            <span className="text-[11px] text-slate-400 font-normal">{cat.percent.toFixed(1)}%</span>
                            <span>{formatValue(cat.value)}</span>
                          </div>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-500" 
                            style={{ width: `${Math.min(cat.percent, 100)}%`, backgroundColor: cat.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center py-10 text-slate-400 text-xs">
                  <span>当前时间范围内暂无支出数据</span>
                </div>
              )}
            </div>

            {/* Trends / Comparison Chart */}
            <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-200/80 space-y-4">
              <h3 className="font-bold text-slate-800 text-sm pb-2 border-b border-slate-100">
                {statsPeriod === 'weekly' && '每周每日收支趋势'}
                {statsPeriod === 'monthly' && '月度预算与实际支出对比'}
                {statsPeriod === '3months' && '近3个月收支走势'}
                {statsPeriod === 'annual' && '年度12个月收支趋势'}
              </h3>

              {(() => {
                let chartData: any[] = [];
                let isBudgetMode = false;

                if (statsPeriod === 'weekly') chartData = weeklyTrendData;
                else if (statsPeriod === 'monthly') { chartData = budgetComparisonData; isBudgetMode = true; }
                else if (statsPeriod === '3months') chartData = threeMonthsTrendData;
                else if (statsPeriod === 'annual') chartData = annualData.monthlyTrend;

                if (chartData.length === 0) {
                  return <p className="text-center py-8 text-slate-400 text-xs">暂无趋势数据</p>;
                }

                return (
                  <div className="h-64 w-full overflow-x-auto no-scrollbar">
                    <ResponsiveContainer width="100%" height="100%" minWidth={320}>
                      <BarChart data={chartData} margin={{ top: 15, right: 15, left: -10, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" interval={0} tick={{fontSize: 10}} stroke="#94a3b8" />
                        <YAxis tick={{fontSize: 10}} stroke="#94a3b8" />
                        <Tooltip cursor={{fill: '#f8fafc'}} formatter={(value: number) => formatValue(value)} />
                        <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '12px', fontSize: '11px' }} />
                        {isBudgetMode ? (
                          <>
                            <Bar dataKey="预算" fill="#e2e8f0" radius={[4, 4, 0, 0]} barSize={16} />
                            <Bar dataKey="已支出" fill={themeColor} radius={[4, 4, 0, 0]} barSize={16} />
                          </>
                        ) : (
                          <>
                            <Bar dataKey="收入" fill="#10b981" radius={[4, 4, 0, 0]} barSize={14} />
                            <Bar dataKey="支出" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={14} />
                          </>
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <CalendarOverview
            transactions={isGlobalStats ? transactions : filteredByLedgerTransactions}
            currencySymbol={selectedCurrency.symbol}
            themeColor={themeColor}
            categories={currentCategoriesList}
            ledgers={ledgers}
            onDeleteTransaction={handleDelete}
            onEditTransaction={setEditingTransaction}
            formatValue={formatValue}
          />
        )}

        {activeTab === 'settings' && (
          <div className="animate-in fade-in duration-300 space-y-4 pb-20">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800">设置与个性化</h2>
                <p className="text-xs text-slate-400 mt-0.5">点击下方各个功能项即可展开管理或设置</p>
              </div>
            </div>

            {/* 1. Account Authentication & Profile Settings Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('profile')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-2xs ${isLoggedIn ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}>
                    {isLoggedIn ? userAvatar : '👤'}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-bold text-slate-800 text-sm">
                        {isLoggedIn ? userName : '游客 (未登录)'}
                      </h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isLoggedIn ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-amber-50 text-amber-600 border border-amber-200'}`}>
                        {isLoggedIn ? '🟢 已登录' : '⚪ 离线游客模式'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isLoggedIn ? userEmail : '点击登录账号，开通数据云端自动同步'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.profile ? '收起' : (isLoggedIn ? '账号中心' : '立即登录')}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.profile ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.profile && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  {isLoggedIn ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">当前账号:</span>
                          <span className="font-bold text-slate-700 font-mono">{userEmail}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">登录方式:</span>
                          <span className="font-bold text-slate-700">{loginType === 'email' ? '邮箱/账号登录' : '手机快捷登录'}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">云端同步状态:</span>
                          <span className="text-emerald-600 font-bold flex items-center space-x-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>已开启实时同步</span>
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">更新个人资料 (昵称与头像)</label>
                        <div className="flex items-center space-x-3">
                          <input
                            type="text"
                            value={userAvatar}
                            onChange={(e) => setUserAvatar(e.target.value)}
                            className="w-12 h-12 text-center text-2xl rounded-2xl border-2 border-slate-100 bg-slate-50 focus:outline-none"
                            title="修改头像"
                          />
                          <input
                            type="text"
                            value={userName}
                            onChange={(e) => setUserName(e.target.value)}
                            className="flex-1 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold outline-none focus:ring-2"
                            style={{ '--tw-ring-color': themeColor } as any}
                            placeholder="请输入您的昵称..."
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowLoginModal(true)}
                          className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5"
                        >
                          <span>🔄</span>
                          <span>切换其他账号</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs rounded-xl border border-rose-200/60 transition-all active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5"
                        >
                          <span>🚪</span>
                          <span>退出当前账号</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200/80 space-y-3">
                      <div className="space-y-1">
                        <h4 className="font-bold text-slate-800 text-sm flex items-center space-x-1.5">
                          <span>🔐</span>
                          <span>当前处于离线游客模式</span>
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          登录账号后可将记账记录同步至云端，实现多设备互通并防止清理浏览器缓存造成数据丢失。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLoginModal(true)}
                        className="w-full py-3 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-98 cursor-pointer flex items-center justify-center space-x-2"
                        style={{ backgroundColor: themeColor }}
                      >
                        <span>🚀 立即登录 / 注册账号</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Auto Bookkeeping Reminder Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('reminder')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl shadow-2xs">
                    🔔
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">自动记账提醒</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {reminderEnabled ? '每日记账提醒已开启' : '提醒已关闭'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-xl ${reminderEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {reminderEnabled ? '已开启' : '已关闭'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.reminder ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.reminder && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">每日未记账横幅提醒</h4>
                      <p className="text-xs text-slate-400 mt-0.5">若当天未录入任何收支，首页将温馨展示轻提醒</p>
                    </div>
                    <button 
                      type="button"
                      onClick={() => setReminderEnabled(!reminderEnabled)}
                      className={`w-12 h-6 rounded-full transition-all relative ${reminderEnabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all ${reminderEnabled ? 'left-6.5' : 'left-0.5'}`} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Ledger Management & New Ledger Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('ledger')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center text-xl shadow-2xs">
                    📓
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">账本管理与创建</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      共 {ledgers.length} 个账本 · 当前: {activeLedger.name}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.ledger ? '收起' : '展开管理'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.ledger ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.ledger && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-5 animate-in fade-in duration-200">
                  <p className="text-xs text-slate-400">多账本独立核算，支持为每个账本设定专属表达主题色</p>

                  {/* Existing Ledgers List */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500">已建账本 ({ledgers.length})</span>
                    <div className="grid grid-cols-1 gap-2">
                      {ledgers.map(l => {
                        const isActive = l.id === activeLedgerId;
                        const count = transactions.filter(t => t.ledgerId === l.id).length;
                        const ledgerColor = l.color || themeColor;
                        return (
                          <div
                            key={l.id}
                            className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                              isActive ? 'bg-slate-50 border-indigo-200 ring-1 ring-indigo-100' : 'bg-white border-slate-100 hover:border-slate-200'
                            }`}
                          >
                            <div className="flex items-center space-x-3 cursor-pointer flex-1" onClick={() => setActiveLedgerId(l.id)}>
                              <div
                                className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-xs"
                                style={{ backgroundColor: ledgerColor + '20' }}
                              >
                                {l.icon}
                              </div>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span className="font-bold text-slate-800 text-sm">{l.name}</span>
                                  {isActive && (
                                    <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                                      当前账本
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: ledgerColor }} />
                                  <span className="font-mono uppercase">{ledgerColor}</span>
                                  <span>·</span>
                                  <span>{count} 笔记录</span>
                                </div>
                              </div>
                            </div>

                            {ledgers.length > 1 && (
                              <button
                                onClick={() => deleteLedger(l.id)}
                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                                title="删除账本"
                              >
                                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* New Ledger Form with Exclusive Color Picker */}
                  <div className="pt-4 border-t border-slate-100 space-y-3.5">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                      <span>➕</span>
                      <span>新增账本</span>
                    </h4>

                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newLedgerIcon}
                          onChange={(e) => setNewLedgerIcon(e.target.value)}
                          className="w-12 h-11 text-center rounded-xl border border-slate-200 bg-slate-50 text-xl focus:ring-1 outline-none"
                          title="账本图标"
                          placeholder="图标"
                        />
                        <input
                          type="text"
                          value={newLedgerName}
                          onChange={(e) => setNewLedgerName(e.target.value)}
                          placeholder="新账本名称 (如: 人工智能 / 旅行 / 家庭)..."
                          className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold focus:ring-1 outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap gap-1 p-2 bg-slate-50 rounded-xl border border-slate-100 text-sm">
                        <span className="text-[10px] text-slate-400 w-full mb-1">快捷图标推荐:</span>
                        {['📓', '📘', '📕', '📗', '💼', '🏠', '✈️', '💳', '🎓', '👶', '🐾', '🚗', '🛒', '🍔', '💰', '🌟'].map(emoji => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => setNewLedgerIcon(emoji)}
                            className={`w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200/60 transition-colors ${newLedgerIcon === emoji ? 'bg-white ring-1 ring-slate-400 shadow-2xs' : ''}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>

                      <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700">选择专属主题颜色</span>
                          <div className="flex items-center space-x-1.5 px-2.5 py-1 bg-white rounded-xl border border-slate-200 shadow-2xs">
                            <span className="w-3.5 h-3.5 rounded-full inline-block shadow-xs" style={{ backgroundColor: newLedgerColor }} />
                            <span className="text-[11px] font-mono font-bold text-slate-600 uppercase">{newLedgerColor}</span>
                            <input
                              type="color"
                              value={newLedgerColor}
                              onChange={(e) => setNewLedgerColor(e.target.value)}
                              className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
                              title="自定义调色盘"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          {PRESET_CAT_COLORS.map(c => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLedgerColor(c)}
                              className={`w-6 h-6 rounded-full ring-offset-1 transition-all ${newLedgerColor === c ? 'ring-2 ring-slate-700 scale-110 shadow-xs' : 'hover:scale-105 opacity-85 hover:opacity-100'}`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>

                        <div className="pt-2 flex items-center space-x-2 text-xs text-slate-400 border-t border-slate-200/60 mt-2">
                          <span>效果预览:</span>
                          <div
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl font-bold text-white text-xs shadow-sm transition-all"
                            style={{ backgroundColor: newLedgerColor }}
                          >
                            <span>{newLedgerIcon || '📓'}</span>
                            <span>{newLedgerName.trim() || '新账本'}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={addLedger}
                        className="w-full py-3 text-white rounded-xl font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5"
                        style={{ backgroundColor: newLedgerColor || themeColor }}
                      >
                        <span>➕</span>
                        <span>创建专属账本</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Category Management Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => setIsCategoryManagerOpen(!isCategoryManagerOpen)}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl shadow-2xs">
                    📂
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">分类管理</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      支出 ({expenseCategories.length}) · 收入 ({incomeCategories.length}) 分类定制
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {isCategoryManagerOpen ? '收起' : '展开管理'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${isCategoryManagerOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {isCategoryManagerOpen && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
                    <button
                      onClick={() => {
                        setManageCatType('expense');
                        setNewCatIcon('📦');
                        setEditingCatState(null);
                      }}
                      className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all ${manageCatType === 'expense' ? 'bg-white shadow-sm' : 'text-slate-500'}`}
                      style={{ color: manageCatType === 'expense' ? themeColor : undefined }}
                    >
                      支出分类
                    </button>
                    <button
                      onClick={() => {
                        setManageCatType('income');
                        setNewCatIcon('🪙');
                        setEditingCatState(null);
                      }}
                      className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all ${manageCatType === 'income' ? 'bg-white shadow-sm' : 'text-slate-500'}`}
                      style={{ color: manageCatType === 'income' ? themeColor : undefined }}
                    >
                      收入分类
                    </button>
                  </div>

                  {/* Categories List */}
                  <div className="space-y-3 mb-6">
                    {(manageCatType === 'expense' ? expenseCategories : incomeCategories).map(cat => {
                      const isEditing = editingCatState?.originalName === cat.name && editingCatState?.catType === manageCatType;

                      if (isEditing) {
                        return (
                          <div key={cat.name} className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-200 space-y-3 animate-in fade-in">
                            <div className="flex justify-between items-center text-xs font-bold text-indigo-900">
                              <span>编辑分类: {cat.name}</span>
                              <button onClick={() => setEditingCatState(null)} className="text-slate-400 hover:text-slate-600 font-normal cursor-pointer">取消</button>
                            </div>

                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={editingCatState.icon}
                                onChange={(e) => setEditingCatState({ ...editingCatState, icon: e.target.value })}
                                className="w-12 h-10 text-center rounded-xl border border-slate-200 bg-white text-lg focus:ring-1 outline-none shadow-xs"
                                placeholder="图标"
                                title="修改图标"
                              />
                              <input
                                type="text"
                                value={editingCatState.name}
                                onChange={(e) => setEditingCatState({ ...editingCatState, name: e.target.value })}
                                className="flex-1 p-2 rounded-xl border border-slate-200 bg-white text-xs font-bold focus:ring-1 outline-none shadow-xs"
                                placeholder="分类名称"
                              />
                            </div>

                            <div className="flex flex-wrap gap-1 p-2 bg-white/80 rounded-xl border border-slate-100 text-sm">
                              {(manageCatType === 'expense'
                                ? ['🍴', '🚗', '🛍️', '🎬', '🏥', '🏠', '☕', '🎮', '✈️', '📚', '🛒', '🍔', '🍿', '🚴', '📱', '📦']
                                : ['💰', '💻', '📈', '🎁', '🪙', '🏆', '🧧', '💵', '💳', '💎']
                              ).map(emoji => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => setEditingCatState({ ...editingCatState, icon: emoji })}
                                  className={`w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 ${editingCatState.icon === emoji ? 'bg-indigo-100 ring-1 ring-indigo-400' : ''}`}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap gap-1.5 p-2 bg-white/80 rounded-xl border border-slate-100">
                              <span className="text-[10px] text-slate-400 w-full mb-1">选择代表颜色:</span>
                              {PRESET_CAT_COLORS.map(c => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setEditingCatState({ ...editingCatState, color: c })}
                                  className={`w-5 h-5 rounded-full ring-offset-1 transition-all ${editingCatState.color === c ? 'ring-2 ring-slate-700 scale-110' : 'hover:scale-105'}`}
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                            </div>

                            <button
                              onClick={handleUpdateCategory}
                              className="w-full py-2.5 text-white rounded-xl font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer"
                              style={{ backgroundColor: themeColor }}
                            >
                              保存修改
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div key={cat.name} className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-100 hover:border-slate-200 transition-all">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-inner" style={{ backgroundColor: cat.color + '20' }}>
                              {cat.icon}
                            </div>
                            <div>
                              <span className="font-bold text-slate-800 text-sm">{cat.name}</span>
                              <div className="flex items-center space-x-1.5 mt-0.5">
                                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: cat.color }} />
                                <span className="text-[10px] text-slate-400 font-mono">{cat.color}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => setEditingCatState({
                                originalName: cat.name,
                                name: cat.name,
                                icon: cat.icon,
                                color: cat.color,
                                catType: manageCatType
                              })}
                              className="px-2.5 py-1.5 bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 rounded-xl text-xs font-bold shadow-2xs hover:border-indigo-200 transition-all flex items-center space-x-1 cursor-pointer"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                              <span>编辑</span>
                            </button>

                            {cat.name !== 'Other' && (
                              <button
                                onClick={() => deleteCategory(cat.name, manageCatType)}
                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                                title="删除分类"
                              >
                                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add New Category */}
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                      <span>➕</span>
                      <span>新增{manageCatType === 'expense' ? '支出' : '收入'}分类</span>
                    </h4>
                    <div className="flex flex-col space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newCatIcon}
                          onChange={(e) => setNewCatIcon(e.target.value)}
                          className="w-12 h-10 text-center rounded-xl border border-slate-200 bg-slate-50 text-lg focus:ring-1 outline-none"
                          title="图标"
                          placeholder="图标"
                        />
                        <input
                          type="text"
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                          placeholder="输入新分类名称"
                          className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold focus:ring-1 outline-none"
                        />
                        <button
                          onClick={addCategory}
                          className="text-white px-4 rounded-xl font-bold text-xs transition-transform active:scale-95 shadow-2xs cursor-pointer"
                          style={{ backgroundColor: themeColor }}
                        >
                          添加
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1 p-2 bg-slate-50 rounded-xl border border-slate-100 text-sm">
                        <span className="text-[10px] text-slate-400 w-full mb-1">快捷图标:</span>
                        {(manageCatType === 'expense'
                          ? ['🍴', '🚗', '🛍️', '🎬', '🏥', '🏠', '☕', '🎮', '✈️', '📚', '🛒', '🍔', '🍿', '🚴', '📱', '📦']
                          : ['💰', '💻', '📈', '🎁', '🪙', '🏆', '<ctrl42>', '💵', '💳', '💎']
                        ).map(emoji => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => setNewCatIcon(emoji)}
                            className={`w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200/60 ${newCatIcon === emoji ? 'bg-white ring-1 ring-slate-400 shadow-2xs' : ''}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 w-full mb-1">分类代表颜色:</span>
                        {PRESET_CAT_COLORS.map(c => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewCatColor(c)}
                            className={`w-5 h-5 rounded-full ring-offset-1 transition-all ${newCatColor === c ? 'ring-2 ring-slate-500 scale-110' : 'hover:scale-105'}`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 5. Tag Management Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('tag')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl shadow-2xs">
                    🏷️
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">标签管理与设置</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      已建 {tags.length} 个多维标记标签 (如冲动消费、必需品等)
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.tag ? '收起' : '展开设置'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.tag ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.tag && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-5 animate-in fade-in duration-200">
                  <p className="text-xs text-slate-400">创建、管理与自定义多维账单标签，方便在记账与筛选时精准标注</p>

                  {/* Existing Tags List */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500">已有标签 ({tags.length})</span>
                    <div className="flex flex-wrap gap-2">
                      {tags.map(t => {
                        const count = transactions.filter(tx => tx.tags?.includes(t.name)).length;
                        return (
                          <div
                            key={t.id}
                            className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 text-xs font-bold shadow-2xs"
                          >
                            <span className="w-2.5 h-2.5 rounded-full inline-block shadow-2xs" style={{ backgroundColor: t.color }} />
                            <span className="text-slate-800">{t.name}</span>
                            <span className="text-[10px] bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded-full font-mono">{count}笔</span>
                            <button
                              type="button"
                              onClick={() => deleteTag(t.id)}
                              className="text-slate-400 hover:text-rose-500 ml-1 transition-colors p-0.5 cursor-pointer"
                              title="删除标签"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Add New Tag Form */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                      <span>➕</span>
                      <span>新增标签</span>
                    </h4>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        placeholder="输入新标签名称 (如 节庆礼物 / 亲子 / 情绪价值)..."
                        className="flex-1 p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold focus:ring-1 outline-none"
                      />
                      <div className="flex items-center space-x-1.5 px-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="w-3.5 h-3.5 rounded-full inline-block shadow-2xs" style={{ backgroundColor: newTagColor }} />
                        <input
                          type="color"
                          value={newTagColor}
                          onChange={(e) => setNewTagColor(e.target.value)}
                          className="w-5 h-5 border-0 bg-transparent cursor-pointer p-0"
                          title="选择标签专属代表颜色"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => addTag()}
                        className="text-white px-4 rounded-xl font-bold text-xs shadow-sm transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: themeColor }}
                      >
                        添加
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 w-full mb-1">标签快捷预设颜色:</span>
                      {PRESET_CAT_COLORS.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewTagColor(c)}
                          className={`w-5 h-5 rounded-full ring-offset-1 transition-all ${newTagColor === c ? 'ring-2 ring-slate-600 scale-110 shadow-2xs' : 'hover:scale-105 opacity-85'}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Data Backup, Import & Export Card (JSON & CSV) */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('export')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl shadow-2xs">
                    📊
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">账单数据导入、导出与 JSON 备份</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      支持 JSON 系统全量数据备份/还原，及 CSV 表格导入/导出
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.export ? '收起' : '展开数据管理'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.export ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.export && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-5 animate-in fade-in duration-200">
                  
                  {/* Sub-section 1: JSON Full Backup & Restore */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                        <span>💾</span>
                        <span>JSON 系统全量备份与还原</span>
                      </h4>
                      <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full font-bold">无损备份</span>
                    </div>
                    
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                      <p className="text-xs text-slate-500 leading-relaxed">
                        全量导出包含多账本、所有收支记录、自定义分类、标签、预算设定及用户偏好，随时可恢复至任意设备。
                      </p>
                      
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={handleExportJSON}
                          className="flex items-center justify-center space-x-1.5 py-2.5 px-3 bg-white hover:bg-slate-100/80 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold shadow-2xs transition-all active:scale-95 cursor-pointer"
                        >
                          <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          <span>导出 JSON 备份</span>
                        </button>

                        <label className="flex items-center justify-center space-x-1.5 py-2.5 px-3 bg-white hover:bg-slate-100/80 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold shadow-2xs transition-all active:scale-95 cursor-pointer">
                          <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                          </svg>
                          <span>导入 JSON 恢复</span>
                          <input
                            type="file"
                            accept=".json,application/json"
                            onChange={handleImportJSON}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Sub-section 2: CSV Import */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                        <span>📥</span>
                        <span>导入 CSV 账单表格</span>
                      </h4>
                      <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold">智能解析</span>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                      <p className="text-xs text-slate-500 leading-relaxed">
                        上传 CSV 表格 (包含<code className="bg-slate-200/70 px-1 py-0.5 rounded text-[10px] font-mono mx-0.5">日期</code>、<code className="bg-slate-200/70 px-1 py-0.5 rounded text-[10px] font-mono mx-0.5">类型</code>、<code className="bg-slate-200/70 px-1 py-0.5 rounded text-[10px] font-mono mx-0.5">分类</code>、<code className="bg-slate-200/70 px-1 py-0.5 rounded text-[10px] font-mono mx-0.5">金额</code>等字段)，系统将自动判重并导入账本。
                      </p>
                      
                      <label className="flex items-center justify-center space-x-2 w-full py-2.5 px-4 bg-white hover:bg-slate-100/80 text-slate-700 rounded-xl border border-slate-200 text-xs font-bold shadow-2xs cursor-pointer transition-all active:scale-98">
                        <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        <span>选择 CSV 文件导入账单</span>
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleImportCSV}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Sub-section 3: CSV Export */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                        <span>📤</span>
                        <span>导出 CSV 账单表格</span>
                      </h4>
                      <span className="text-[10px] text-slate-400">带有 UTF-8 BOM，防 Excel 乱码</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleExportCSV('current')}
                        className="flex flex-col items-center justify-center p-3.5 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-200/80 transition-all active:scale-95 text-left cursor-pointer"
                      >
                        <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 mb-0.5">
                          <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span>导出当前账本</span>
                        </div>
                        <span className="text-[10px] text-slate-400">({activeLedger.name} · {filteredByLedgerTransactions.length}条)</span>
                      </button>

                      <button
                        onClick={() => handleExportCSV('all')}
                        className="flex flex-col items-center justify-center p-3.5 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-200/80 transition-all active:scale-95 text-left cursor-pointer"
                      >
                        <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 mb-0.5">
                          <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          <span>导出全部账本</span>
                        </div>
                        <span className="text-[10px] text-slate-400">(共 {transactions.length}条记录)</span>
                      </button>
                    </div>
                  </div>

                </div>
              )}
            </div>

            {/* 7. iOS PWA Guidance Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('pwa')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-2xs">
                    📱
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">iOS PWA 适配与添加到 iPhone 主屏幕</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      适配 Safari 全屏无栏 App、专属图标与桌面独立运行
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.pwa ? '收起' : '安装指南'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.pwa ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.pwa && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    本网页已完全支持 iOS PWA 标准 (Mobile Web App Standalone)。支持添加到 iPhone / iPad 主屏幕后，以全屏独立的原生应用界面极速唤醒。
                  </p>

                  <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/80 space-y-2.5">
                    <div className="flex items-center space-x-2 text-xs font-bold text-indigo-900">
                      <span>✨ PWA 特性：</span>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                      <li>生成与 iOS 沉浸适配的 App 图标及 Web App Manifest</li>
                      <li>自动适配 iPhone 顶部刘海屏/灵动岛及底部 Safe Area 安全区</li>
                      <li>桌面唤醒后无 Safari 浏览器地址栏和底部操作栏，真正独立运行</li>
                      <li>内置离线缓存与 localStorage 本地持久化储存</li>
                    </ul>
                  </div>

                  <button
                    onClick={() => setShowPwaGuideModal(true)}
                    className="w-full py-3 px-4 text-white font-bold text-xs rounded-xl shadow-xs transition-all active:scale-98 flex items-center justify-center space-x-2 cursor-pointer"
                    style={{ backgroundColor: themeColor }}
                  >
                    <span>📱 查看添加到 iPhone 主屏幕 3 步教程</span>
                  </button>
                </div>
              )}
            </div>

            {/* 7. Theme Color Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all">
              <button
                type="button"
                onClick={() => toggleSettingSection('theme')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center text-xl shadow-2xs">
                    🎨
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">系统主题颜色</h3>
                    <p className="text-xs text-slate-400 mt-0.5 flex items-center space-x-1.5">
                      <span>当前:</span>
                      <span className="w-2.5 h-2.5 rounded-full inline-block shadow-2xs" style={{ backgroundColor: themeColor }} />
                      <span className="font-mono uppercase font-bold text-slate-600">{themeColor}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.theme ? '收起' : '切换色彩'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${openSettingsSections.theme ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.theme && (
                <div className="px-6 pb-6 pt-3 border-t border-slate-100 space-y-4 animate-in fade-in duration-200">
                  <p className="text-xs text-slate-400">选取或输入自定义调色盘颜色，全局色彩风格即时生效</p>

                  <div className="flex items-center space-x-2 pt-1">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-mono">#</span>
                      <input
                        type="text"
                        value={themeColor.startsWith('#') ? themeColor.slice(1) : themeColor}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          if (/^[0-9A-Fa-f]{0,6}$/.test(val)) {
                            setThemeColor(`#${val}`);
                          }
                        }}
                        placeholder="输入 HEX 颜色代码 (如 6366f1)"
                        maxLength={6}
                        className="w-full pl-7 pr-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono font-bold uppercase text-slate-700 focus:ring-1 outline-none"
                      />
                    </div>
                    <label className="flex items-center justify-center px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-bold transition-colors cursor-pointer space-x-1.5 shadow-2xs">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                      </svg>
                      <span>取色盘</span>
                      <input
                        type="color"
                        value={themeColor}
                        onChange={(e) => setThemeColor(e.target.value)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Preset Swatches */}
                  <div className="pt-2">
                    <span className="text-[10px] text-slate-400 block mb-2 font-bold uppercase tracking-wider">快捷预设主题色</span>
                    <div className="grid grid-cols-6 gap-2">
                      {THEME_COLORS.map(color => (
                        <button
                          key={color.hex}
                          onClick={() => setThemeColor(color.hex)}
                          className={`w-full h-8 rounded-xl transition-all ${themeColor.toLowerCase() === color.hex.toLowerCase() ? 'ring-2 ring-offset-2 ring-slate-600 scale-105 shadow-xs' : 'hover:scale-105 opacity-90 hover:opacity-100'}`}
                          style={{ backgroundColor: color.hex }}
                          title={color.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* 8. Danger Zone Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden transition-all border-red-100">
              <button
                type="button"
                onClick={() => toggleSettingSection('reset')}
                className="w-full p-5 flex items-center justify-between text-left hover:bg-rose-50/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl shadow-2xs">
                    ⚠️
                  </div>
                  <div>
                    <h3 className="font-bold text-rose-700 text-sm">重置应用与数据</h3>
                    <p className="text-xs text-rose-400 mt-0.5">
                      危险操作 · 清空所有本地账本及历史数据
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-xl">
                    {openSettingsSections.reset ? '收起' : '极简清空'}
                  </span>
                  <svg
                    className={`w-5 h-5 text-rose-400 transition-transform duration-200 ${openSettingsSections.reset ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {openSettingsSections.reset && (
                <div className="px-6 pb-6 pt-3 border-t border-rose-100 space-y-4 animate-in fade-in duration-200">
                  <p className="text-xs text-rose-500 font-medium">警告：重置将无法恢复地彻底抹除所有的账单、分类、标签和偏好配置。</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('⚠️ 警告：重置应用将清空本地所有记录和配置！确认要重置吗？')) {
                        localStorage.clear();
                        window.location.reload();
                      }
                    }}
                    className="w-full flex items-center justify-center space-x-2 p-3.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-2xl font-bold transition-transform active:scale-95 cursor-pointer shadow-2xs"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span>彻底重置应用数据</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Edit Transaction Modal */}
      {editingTransaction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-xl">✏️</span>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">修改账单记录</h3>
                  <p className="text-[11px] text-slate-400">更新收支金额、分类或所属账本</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTransaction(null)}
                className="w-8 h-8 rounded-full bg-slate-200/60 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleUpdateTransaction} className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    const defaultCat = expenseCategories[0]?.name || 'Other';
                    setEditingTransaction({
                      ...editingTransaction,
                      type: 'expense',
                      category: expenseCategories.some(c => c.name === editingTransaction.category) ? editingTransaction.category : defaultCat
                    });
                  }}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    editingTransaction.type === 'expense' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  支出
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defaultCat = incomeCategories[0]?.name || 'Other';
                    setEditingTransaction({
                      ...editingTransaction,
                      type: 'income',
                      category: incomeCategories.some(c => c.name === editingTransaction.category) ? editingTransaction.category : defaultCat
                    });
                  }}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    editingTransaction.type === 'income' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  收入
                </button>
              </div>

              {/* Amount Input */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">金额</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-lg font-bold text-slate-400">{selectedCurrency.symbol}</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editingTransaction.amount || ''}
                    onChange={(e) => setEditingTransaction({ ...editingTransaction, amount: parseFloat(e.target.value) || 0 })}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xl font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Category Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">选择分类</label>
                <div className="grid grid-cols-4 gap-2 max-h-36 overflow-y-auto p-1 bg-slate-50 rounded-2xl border border-slate-100">
                  {(editingTransaction.type === 'expense' ? expenseCategories : incomeCategories).map(cat => {
                    const isSelected = editingTransaction.category === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setEditingTransaction({ ...editingTransaction, category: cat.name })}
                        className={`p-2 rounded-xl flex flex-col items-center justify-center text-center transition-all ${
                          isSelected ? 'bg-white shadow-sm ring-2 ring-indigo-500 font-bold' : 'hover:bg-slate-200/50 text-slate-600'
                        }`}
                      >
                        <span className="text-lg">{cat.icon}</span>
                        <span className="text-[10px] mt-0.5 truncate w-full">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ledger Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">所属账本</label>
                <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
                  {ledgers.map(l => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setEditingTransaction({ ...editingTransaction, ledgerId: l.id })}
                      className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center space-x-1 ${
                        editingTransaction.ledgerId === l.id ? 'bg-white shadow-xs text-slate-800 ring-1 ring-slate-300' : 'text-slate-500 hover:bg-slate-200/50'
                      }`}
                    >
                      <span>{l.icon}</span>
                      <span>{l.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Input */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">交易日期</label>
                <input
                  type="date"
                  required
                  value={editingTransaction.date ? editingTransaction.date.split('T')[0] : ''}
                  onChange={(e) => setEditingTransaction({
                    ...editingTransaction,
                    date: e.target.value ? new Date(e.target.value).toISOString() : editingTransaction.date
                  })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Description / Remark Input */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">备注说明</label>
                <input
                  type="text"
                  value={editingTransaction.description || ''}
                  onChange={(e) => setEditingTransaction({ ...editingTransaction, description: e.target.value })}
                  placeholder="说明/描述 (可选)..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Tag Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">选择标签 (可多选)</label>
                <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 rounded-2xl border border-slate-100 min-h-[40px]">
                  {tags.map(t => {
                    const isSelected = editingTransaction.tags?.includes(t.name);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          const current = editingTransaction.tags || [];
                          const updated = isSelected
                            ? current.filter(name => name !== t.name)
                            : [...current, t.name];
                          setEditingTransaction({ ...editingTransaction, tags: updated });
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                          isSelected ? 'text-white shadow-sm scale-105' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                        }`}
                        style={{
                          backgroundColor: isSelected ? t.color : undefined
                        }}
                      >
                        <span>🏷️</span>
                        <span>{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Footer Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(editingTransaction.id)}
                  className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>删除单项</span>
                </button>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setEditingTransaction(null)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
                    style={{ backgroundColor: themeColor }}
                  >
                    保存修改
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Login / Register / Switch Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[110] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="text-center space-y-1.5">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-3xl mx-auto shadow-xs border border-indigo-100">
                {isLoggedIn ? userAvatar : '🔐'}
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                {isLoggedIn ? '账号中心与切换' : '登录 / 注册记账账号'}
              </h3>
              <p className="text-xs text-slate-500">
                {isLoggedIn ? `当前已登录账号: ${userEmail}` : '开启云端同步，防止记录丢失'}
              </p>
            </div>

            {/* Quick Account Switcher Options if already logged in */}
            {isLoggedIn && (
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>当前在线账号:</span>
                  <span className="text-emerald-600 flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>同步中</span>
                  </span>
                </div>
                <div className="flex items-center space-x-3 p-2.5 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-2xl">{userAvatar}</div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs text-slate-800 truncate">{userName}</div>
                    <div className="text-[10px] text-slate-400 truncate">{userEmail}</div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 py-2 px-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs rounded-xl border border-rose-200/60 transition-all cursor-pointer flex items-center justify-center space-x-1"
                  >
                    <span>🚪</span>
                    <span>退出登录</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoggedIn(false);
                      setLoginInputEmail('');
                    }}
                    className="flex-1 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold text-xs rounded-xl border border-indigo-200/60 transition-all cursor-pointer flex items-center justify-center space-x-1"
                  >
                    <span>🔄</span>
                    <span>切换其他账号</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tabbed Login Form when NOT logged in or switching */}
            {!isLoggedIn && (
              <div className="space-y-4">
                <div className="flex bg-slate-100 p-1 rounded-2xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setLoginTab('login')}
                    className={`flex-1 py-2 rounded-xl transition-all cursor-pointer ${loginTab === 'login' ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-400'}`}
                  >
                    账号登录
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginTab('register')}
                    className={`flex-1 py-2 rounded-xl transition-all cursor-pointer ${loginTab === 'register' ? 'bg-white text-slate-800 shadow-2xs' : 'text-slate-400'}`}
                  >
                    快速注册
                  </button>
                </div>

                <form onSubmit={handleFormSubmitLogin} className="space-y-3">
                  {loginTab === 'register' && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider">用户昵称</label>
                      <input
                        type="text"
                        required
                        value={loginInputName}
                        onChange={(e) => setLoginInputName(e.target.value)}
                        placeholder="请输入昵称 (如: 记账达人)"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider">邮箱 / 手机号</label>
                    <input
                      type="text"
                      required
                      value={loginInputEmail}
                      onChange={(e) => setLoginInputEmail(e.target.value)}
                      placeholder="例: huadfan@gmail.com 或 手机号"
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider">登录密码</label>
                    <input
                      type="password"
                      required
                      value={loginInputPassword}
                      onChange={(e) => setLoginInputPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer mt-1"
                    style={{ backgroundColor: themeColor }}
                  >
                    {loginTab === 'login' ? '立即登录' : '注册并自动登录'}
                  </button>
                </form>

                {/* Quick Demo Login Preset Buttons */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">⚡ 快捷演示账号一键登录:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickLogin('huadfan@gmail.com', '理财达人', '🦊', 'email')}
                      className="p-2 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200/80 text-left cursor-pointer transition-all active:scale-95"
                    >
                      <div className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                        <span>🦊</span>
                        <span>huadfan</span>
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">huadfan@gmail.com</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickLogin('13800138000', 'VIP财神', '🐯', 'phone')}
                      className="p-2 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200/80 text-left cursor-pointer transition-all active:scale-95"
                    >
                      <div className="text-[11px] font-bold text-slate-800 flex items-center space-x-1">
                        <span>🐯</span>
                        <span>VIP财神</span>
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">13800138000 (手机)</div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* iOS PWA Add-to-HomeScreen Guide Modal */}
      {showPwaGuideModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setShowPwaGuideModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-3xl mx-auto shadow-xs border border-indigo-100">
                📱
              </div>
              <h3 className="text-lg font-bold text-slate-800">添加到 iPhone 主屏幕</h3>
              <p className="text-xs text-slate-500">获取全屏原生 App 极速无缝记账体验</p>
            </div>

            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs text-slate-700">
              <div className="flex items-start space-x-3">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[11px] shrink-0">1</span>
                <div className="leading-relaxed">在 Safari 浏览器底部控制栏点击<span className="font-bold text-indigo-600 mx-1">【分享】</span>图标 (带向上箭头的方框)</div>
              </div>
              <div className="flex items-start space-x-3">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[11px] shrink-0">2</span>
                <div className="leading-relaxed">在弹出的操作菜单中向下滑动，找到并选择<span className="font-bold text-indigo-600 mx-1">【添加到主屏幕】</span></div>
              </div>
              <div className="flex items-start space-x-3">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-[11px] shrink-0">3</span>
                <div className="leading-relaxed">点击右上角<span className="font-bold text-indigo-600 mx-1">【添加】</span>，iPhone 桌面即生成“智能记账”独立 App！</div>
              </div>
            </div>

            <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100 text-[11px] text-indigo-900 flex items-center space-x-2">
              <span>💡</span>
              <span className="leading-tight">添加到主屏幕后，启动即为独立全屏，无需地址栏，体验与原生 App 完全一致！</span>
            </div>

            <button
              type="button"
              onClick={() => setShowPwaGuideModal(false)}
              className="w-full py-3 text-white font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer"
              style={{ backgroundColor: themeColor }}
            >
              我知道了
            </button>
          </div>
        </div>
      )}

      {/* Bottom Tabs */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white/90 backdrop-blur-xl border-t border-slate-200 safe-bottom z-50">
        <div className="flex justify-around items-center h-20 px-4">
          {[
            { id: 'home', label: '账本', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
            { id: 'stats', label: '统计', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
            { id: 'add', isCenter: true },
            { id: 'ai', label: '日历总览', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
            { id: 'settings', label: '设置', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.065-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' }
          ].map(tab => tab.isCenter ? (
            <div key="add-center" className="relative -top-8 flex items-center justify-center">
              <button onClick={() => setActiveTab('add')} className="text-white w-16 h-16 rounded-full flex items-center justify-center shadow-2xl active:scale-90 transition-all ring-4 ring-white" style={{ backgroundColor: themeColor, boxShadow: `0 10px 25px -5px ${themeColor}60` }}><svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" /></svg></button>
            </div>
          ) : (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as AppTab)} className="flex flex-col items-center justify-center space-y-1 w-16 transition-all" style={{ color: activeTab === tab.id ? themeColor : '#94a3b8', transform: activeTab === tab.id ? 'scale(1.1)' : 'scale(1)' }}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill={activeTab === tab.id ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} /></svg>
              <span className="text-[10px] font-bold">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default App;
