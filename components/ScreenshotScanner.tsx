import React, { useState, useRef, useEffect } from 'react';
import { Category, Ledger, ScreenshotParsedResult, TransactionType } from '../types';
import { scanScreenshot } from '../services/geminiService';

interface Props {
  themeColor: string;
  currencySymbol: string;
  categories: Category[];
  ledgers: Ledger[];
  activeLedgerId: string;
  onAddTransaction: (transaction: {
    amount: number;
    description: string;
    category: string;
    type: TransactionType;
    date: string;
    ledgerId: string;
  }) => void;
  onClose?: () => void;
}

export const ScreenshotScanner: React.FC<Props> = ({
  themeColor,
  currencySymbol,
  categories,
  ledgers,
  activeLedgerId,
  onAddTransaction,
  onClose
}) => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<ScreenshotParsedResult | null>(null);

  // Editable Form fields after scan
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [ledgerId, setLedgerId] = useState(activeLedgerId);
  const [paymentMethod, setPaymentMethod] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle clipboard paste (Ctrl+V / Cmd+V)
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

  const processImageFile = (file: File) => {
    setErrorMsg(null);
    setParsedResult(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('请上传有效的图片文件（如 PNG, JPG, WEBP 格式截图）');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target?.result as string;
      setImagePreview(base64Data);
      await handleRecognize(base64Data, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleRecognize = async (base64Data: string, mimeType: string) => {
    setIsScanning(true);
    setErrorMsg(null);

    try {
      const result = await scanScreenshot(base64Data, mimeType);
      
      if (!result.amount || isNaN(result.amount)) {
        throw new Error('未能识别出有效的交易金额，请确认截图是否包含交易明细');
      }

      setParsedResult(result);
      setAmount(result.amount.toString());
      setDescription(result.description || '截图识别交易');
      setType(result.type || 'expense');
      setDate(result.date || new Date().toISOString().split('T')[0]);
      setPaymentMethod(result.paymentMethod || '');

      // Match category from categories list or fallback to 'Other'
      const matchedCat = categories.find(c => 
        c.name.toLowerCase() === (result.category || '').toLowerCase()
      );
      setCategory(matchedCat ? matchedCat.name : 'Other');

    } catch (err: any) {
      console.error("Screenshot OCR error:", err);
      setErrorMsg(err.message || 'AI 识别截图失败，请确保图片清晰或手动填写');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('请输入有效的交易金额');
      return;
    }

    onAddTransaction({
      amount: numAmount,
      description: description.trim() || (type === 'expense' ? '截屏消费' : '截屏收入'),
      category,
      type,
      date,
      ledgerId
    });

    // Reset state
    setImagePreview(null);
    setParsedResult(null);
    if (onClose) onClose();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm transition-all space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <div className="p-2 rounded-xl text-white font-bold text-lg" style={{ backgroundColor: themeColor }}>
            📸
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-base">截屏智能记账</h3>
            <p className="text-xs text-slate-400">支持微信/支付宝/银行卡/账单截图，AI 自动识别明细</p>
          </div>
        </div>
        {onClose && (
          <button 
            onClick={onClose} 
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            ✕
          </button>
        )}
      </div>

      {/* Upload area or Preview */}
      {!imagePreview ? (
        <div 
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) processImageFile(file);
          }}
          className="border-2 border-dashed border-slate-200 hover:border-indigo-300 rounded-2xl p-8 text-center cursor-pointer bg-slate-50 hover:bg-slate-100/80 transition-all flex flex-col items-center justify-center space-y-3 group"
        >
          <div className="w-14 h-14 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 text-2xl group-hover:scale-110 transition-transform" style={{ color: themeColor, backgroundColor: themeColor + '15' }}>
            📥
          </div>
          <div>
            <p className="font-bold text-slate-700 text-sm mb-1">点击选择或拖拽交易截图</p>
            <p className="text-xs text-slate-400">或按 <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono shadow-xs">Ctrl + V</kbd> 直接粘贴剪贴板中的截图</p>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-center pt-2">
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded text-[10px] font-medium">微信支付账单</span>
            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-medium">支付宝成功凭证</span>
            <span className="px-2 py-0.5 bg-amber-50 text-amber-600 rounded text-[10px] font-medium">银行卡短信通知</span>
            <span className="px-2 py-0.5 bg-purple-50 text-purple-600 rounded text-[10px] font-medium">电子小票/订单</span>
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
        <div className="space-y-4">
          {/* Image preview & action */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 flex items-center justify-center max-h-56">
            <img 
              src={imagePreview} 
              alt="交易截图" 
              className="max-h-56 w-auto object-contain"
            />
            <button
              onClick={() => {
                setImagePreview(null);
                setParsedResult(null);
              }}
              className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white p-1.5 rounded-full text-xs transition-colors backdrop-blur-xs"
              title="重新选择"
            >
              ✕ 重新选择
            </button>

            {isScanning && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-white p-4 space-y-3">
                <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                <p className="font-bold text-sm tracking-wide">Gemini AI 正在解析截图...</p>
                <p className="text-xs text-white/70">正在识别金额、商户、分类及日期</p>
              </div>
            )}
          </div>

          {/* Error notice */}
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs flex items-center space-x-2">
              <span>⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Parsed Result Confirmation Form */}
          {parsedResult && (
            <form onSubmit={handleSubmit} className="space-y-4 pt-2 animate-in fade-in">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="font-medium">✨ AI 已成功识别截图信息</span>
                {paymentMethod && (
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-medium">{paymentMethod}</span>
                )}
              </div>

              {/* Type Switcher */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${type === 'expense' ? 'bg-white text-red-500 shadow-sm' : 'text-slate-500'}`}
                >
                  支出
                </button>
                <button
                  type="button"
                  onClick={() => setType('income')}
                  className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${type === 'income' ? 'bg-white text-emerald-500 shadow-sm' : 'text-slate-500'}`}
                >
                  收入
                </button>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">金额 ({currencySymbol})</label>
                <input 
                  type="number" 
                  step="0.01" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full text-2xl font-bold p-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  style={{ color: type === 'expense' ? '#ef4444' : '#10b981' }}
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">商户/明细描述</label>
                <input 
                  type="text" 
                  value={description} 
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  placeholder="例如：星巴克咖啡 / 滴滴出行"
                  required
                />
              </div>

              {/* Category & Date & Ledger */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-400 mb-1">账单分类</label>
                  <select 
                    value={category} 
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none"
                  >
                    {categories.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-400 mb-1">交易日期</label>
                  <input 
                    type="date" 
                    value={date} 
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Target Ledger */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">存入账本</label>
                <select 
                  value={ledgerId} 
                  onChange={(e) => setLedgerId(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none"
                >
                  {ledgers.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.icon} {l.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 rounded-xl font-bold text-white shadow-md active:scale-95 transition-all text-sm flex items-center justify-center space-x-1"
                style={{ backgroundColor: themeColor }}
              >
                <span>确认入账</span>
                <span>({currencySymbol}{parseFloat(amount || '0').toFixed(2)})</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
