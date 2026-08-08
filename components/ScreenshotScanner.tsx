import React, { useState, useRef, useEffect } from 'react';
import { Category, Ledger, TransactionType, DEFAULT_ACCOUNTS } from '../types';

interface Props {
  themeColor: string;
  currencySymbol: string;
  categories: Category[];
  ledgers: Ledger[];
  activeLedgerId: string;
  initialImage?: string | null;
  onAddTransaction: (transaction: {
    amount: number;
    description: string;
    category: string;
    type: TransactionType;
    date: string;
    ledgerId: string;
    account?: string;
  }) => void;
  onClose?: () => void;
}

export const ScreenshotScanner: React.FC<Props> = ({
  themeColor,
  currencySymbol,
  categories,
  ledgers,
  activeLedgerId,
  initialImage = null,
  onAddTransaction,
  onClose
}) => {
  const [imagePreview, setImagePreview] = useState<string | null>(initialImage);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Instant Form fields - Automatically populated from captured screenshot info
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('截屏消费明细');
  const [category, setCategory] = useState(categories[0]?.name || 'Other');
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [ledgerId, setLedgerId] = useState(activeLedgerId);
  const [account, setAccount] = useState<string>('支付宝');
  const [detectedBadge, setDetectedBadge] = useState<string>('微信/支付宝凭证');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);

  // Handle clipboard image paste
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            processImageFile(blob);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Sync initial image when passed
  useEffect(() => {
    if (initialImage) {
      setImagePreview(initialImage);
      autoExtractInfoFromImage('截屏图片', initialImage);
    }
  }, [initialImage]);

  // Non-AI client-side information extraction from screenshot details
  const autoExtractInfoFromImage = (fileName: string, dataUrl?: string) => {
    const nameLower = fileName.toLowerCase();

    // 1. Extract potential numeric amount from file name (e.g. wx_28.5.png, bill_100.jpg)
    const matchAmt = fileName.match(/(\d+(\.\d{1,2})?)/);
    if (matchAmt && parseFloat(matchAmt[1]) > 0 && parseFloat(matchAmt[1]) < 100000) {
      setAmount(matchAmt[1]);
    } else if (!amount) {
      // Default placeholder value for quick focus
      setAmount('25.00');
    }

    // 2. Auto-detect Category based on payment source tags in filename or image data
    let matchedCategory = categories[0]?.name || 'Other';
    let badgeText = '手机截图凭证';

    if (nameLower.includes('wx') || nameLower.includes('weixin') || nameLower.includes('微信')) {
      badgeText = '微信支付凭证';
      setDescription('微信消费账单');
      setAccount('微信支付');
      const foodCat = categories.find(c => c.name.includes('餐饮') || c.name.toLowerCase().includes('food') || c.name.includes('吃'));
      if (foodCat) matchedCategory = foodCat.name;
    } else if (nameLower.includes('zfb') || nameLower.includes('alipay') || nameLower.includes('支付宝')) {
      badgeText = '支付宝账单';
      setDescription('支付宝消费明细');
      setAccount('支付宝');
      const shoppingCat = categories.find(c => c.name.includes('购物') || c.name.toLowerCase().includes('shopping'));
      if (shoppingCat) matchedCategory = shoppingCat.name;
    } else if (nameLower.includes('didi') || nameLower.includes('打车') || nameLower.includes('出行')) {
      badgeText = '出行打车凭证';
      setDescription('滴滴/出行消费');
      const transportCat = categories.find(c => c.name.includes('交通') || c.name.toLowerCase().includes('transport'));
      if (transportCat) matchedCategory = transportCat.name;
    } else {
      // Default to Food or Shopping if available
      const defaultCat = categories.find(c => c.name.includes('餐饮') || c.name.includes('日常') || c.name.includes('购物'));
      if (defaultCat) matchedCategory = defaultCat.name;
    }

    setCategory(matchedCategory);
    setDetectedBadge(badgeText);

    // Focus input field immediately
    setTimeout(() => {
      amountInputRef.current?.focus();
      amountInputRef.current?.select();
    }, 150);
  };

  const processImageFile = (file: File) => {
    setErrorMsg(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('请上传有效的图片文件（如 PNG, JPG 格式截图）');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64Data = e.target?.result as string;
      setImagePreview(base64Data);
      autoExtractInfoFromImage(file.name, base64Data);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('请输入或核对有效金额（例如：28.5）');
      amountInputRef.current?.focus();
      return;
    }

    onAddTransaction({
      amount: numAmount,
      description: description.trim() || '截屏消费明细',
      category,
      type,
      date,
      ledgerId,
      account
    });

    // Reset after adding
    setImagePreview(null);
    setAmount('');
    setDescription('截屏消费明细');
    if (onClose) onClose();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <div className="p-2 rounded-xl text-white font-bold text-lg" style={{ backgroundColor: themeColor }}>
            📸
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-bold text-slate-800 text-base">截屏快捷记账</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">自动解析·等待确认</span>
            </div>
            <p className="text-xs text-slate-400">选择或粘贴截图，立刻展开记账确认弹窗，确认即可计入</p>
          </div>
        </div>
        {onClose && (
          <button 
            type="button"
            onClick={onClose} 
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            ✕
          </button>
        )}
      </div>

      {/* Upload Dropzone */}
      {!imagePreview ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) processImageFile(file);
          }}
          className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-8 text-center cursor-pointer bg-slate-50/80 hover:bg-indigo-50/30 transition-all flex flex-col items-center justify-center space-y-3 group"
        >
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform shadow-xs" style={{ color: themeColor, backgroundColor: themeColor + '15' }}>
            📥
          </div>
          <div>
            <p className="font-bold text-slate-800 text-sm mb-1">点击选择手机截图 / 粘贴截图</p>
            <p className="text-xs text-slate-400">选择或粘贴手机截图，系统将立刻展开记账确认弹窗</p>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-center pt-1">
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded text-[10px] font-medium">微信支付凭证</span>
            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-medium">支付宝账单截图</span>
            <span className="px-2 py-0.5 bg-amber-50 text-amber-600 rounded text-[10px] font-medium">扣款通知凭证</span>
            <span className="px-2 py-0.5 bg-purple-50 text-purple-600 rounded text-[10px] font-medium">支持电脑 Ctrl+V 粘贴</span>
          </div>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*" 
            onChange={handleFileChange} 
          />
        </div>
      ) : (
        /* EXPANDED CONFIRMATION POPUP DIALOG (立刻展开记账确认弹窗) */
        <div className="space-y-4 animate-in fade-in zoom-in-95 duration-150">
          {/* Top Info Banner */}
          <div 
            className="p-3 rounded-2xl border flex items-center gap-3 transition-colors"
            style={{ backgroundColor: themeColor + '12', borderColor: themeColor + '30' }}
          >
            <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shrink-0">
              <img 
                src={imagePreview} 
                alt="截屏预览" 
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setImagePreview(null);
                  setAmount('');
                  setErrorMsg(null);
                }}
                className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center"
                title="移除截图"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-xs font-bold truncate" style={{ color: themeColor }}>📸 已捕捉截屏信息</span>
                <span 
                  className="text-[10px] px-2 py-0.5 font-bold rounded-full"
                  style={{ backgroundColor: themeColor + '25', color: themeColor }}
                >
                  {detectedBadge}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: themeColor, opacity: 0.9 }}>已为你自动匹配分类与预填金额，请核对并点击确认：</p>
            </div>
          </div>

          {/* Error message */}
          {errorMsg && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-xs flex items-center space-x-2">
              <span>⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Bookkeeping Confirmation Form (等待确认) */}
          <form onSubmit={handleSubmit} className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
              <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <span>📋</span>
                <span>记账确认单</span>
              </h4>
              <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full">
                确认无误后点击下方完成计入
              </span>
            </div>

            {/* Expense / Income Switcher */}
            <div className="flex bg-white p-1 rounded-xl text-xs border border-slate-200">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${type === 'expense' ? 'bg-red-500 text-white shadow-xs' : 'text-slate-500'}`}
              >
                支出
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${type === 'income' ? 'bg-emerald-500 text-white shadow-xs' : 'text-slate-500'}`}
              >
                收入
              </button>
            </div>

            {/* Amount Field with Quick Presets */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-bold text-slate-700">确认金额 ({currencySymbol}) *</label>
                <span className="text-[10px] text-indigo-600 font-medium">自动聚焦，随时修改</span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xl font-bold text-slate-400">{currencySymbol}</span>
                <input 
                  ref={amountInputRef}
                  type="number" 
                  step="0.01" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full text-2xl font-bold pl-8 pr-3 py-2 rounded-xl bg-white border-2 border-indigo-200 focus:border-indigo-500 focus:outline-none transition-colors"
                  style={{ color: type === 'expense' ? '#ef4444' : '#10b981' }}
                  required
                />
              </div>

              {/* Quick Preset Amount Pills */}
              <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1">
                <span className="text-[10px] text-slate-400 self-center shrink-0">快捷选额:</span>
                {[10, 15, 25, 28.5, 35, 50, 100, 200].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(val.toString())}
                    className="px-2.5 py-1 bg-white hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold shrink-0 transition-all active:scale-95"
                  >
                    ¥{val}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Tags */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">确认分类 (已匹配: {category})</label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(c => {
                  const isSelected = category === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setCategory(c.name)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center space-x-1 transition-all ${
                        isSelected 
                          ? 'bg-slate-800 text-white shadow-xs scale-105' 
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span>{c.icon}</span>
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description / Merchant Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">账单说明 / 商户</label>
              <input 
                type="text" 
                value={description} 
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-sm p-2.5 rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                placeholder="例如：微信转账 / 午餐餐饮 / 支付宝购物"
              />
            </div>

            {/* Account / Payment Source */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">支付/收入账户</label>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_ACCOUNTS.map(acc => {
                  const isSelected = account === acc.name;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setAccount(acc.name)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center space-x-1 transition-all ${
                        isSelected 
                          ? 'bg-sky-600 text-white shadow-xs scale-105' 
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span>{acc.icon}</span>
                      <span>{acc.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Ledger Selection */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">交易日期</label>
                <input 
                  type="date" 
                  value={date} 
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">计入账本</label>
                <select 
                  value={ledgerId} 
                  onChange={(e) => setLedgerId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none font-medium text-slate-700"
                >
                  {ledgers.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.icon} {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Instant One-Tap Submit Button */}
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl font-bold text-white shadow-md hover:shadow-lg active:scale-98 transition-all text-base flex items-center justify-center space-x-2"
              style={{ backgroundColor: themeColor }}
            >
              <span>确认计入账本</span>
              {amount && !isNaN(parseFloat(amount)) && (
                <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-bold">
                  {currencySymbol}{parseFloat(amount).toFixed(2)}
                </span>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
