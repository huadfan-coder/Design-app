import React, { useState, useEffect } from 'react';
import { Category, Ledger, QuickShortcut, TransactionType, DEFAULT_ACCOUNTS } from '../types';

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
    account?: string;
  }) => void;
  onClose?: () => void;
}

const DEFAULT_PRESET_SHORTCUTS: QuickShortcut[] = [
  { id: '1', title: '瑞幸咖啡', icon: '☕', amount: 28, type: 'expense', category: 'Food', description: '美式/拿铁咖啡', account: '微信支付' },
  { id: '2', title: '滴滴打车', icon: '🚕', amount: 25, type: 'expense', category: 'Transport', description: '日常打车出行', account: '支付宝' },
  { id: '3', title: '美团外卖', icon: '🍱', amount: 35, type: 'expense', category: 'Food', description: '工作日外卖', account: '微信支付' },
  { id: '4', title: '超市买菜', icon: '🛒', amount: 100, type: 'expense', category: 'Shopping', description: '生鲜水果零食', account: '支付宝' },
  { id: '5', title: '汽车加油', icon: '⛽', amount: 200, type: 'expense', category: 'Transport', description: '汽车加油', account: '银行卡' },
  { id: '6', title: '月度工资', icon: '💰', amount: 12000, type: 'income', category: 'Salary', description: '薪资发放', account: '银行卡' },
];

export const ShortcutsManager: React.FC<Props> = ({
  themeColor,
  currencySymbol,
  categories,
  ledgers,
  activeLedgerId,
  onAddTransaction,
  onClose
}) => {
  const [shortcuts, setShortcuts] = useState<QuickShortcut[]>(() => {
    const saved = localStorage.getItem('quick_shortcuts');
    return saved ? JSON.parse(saved) : DEFAULT_PRESET_SHORTCUTS;
  });

  const [activeTab, setActiveTab] = useState<'presets' | 'fast_entry' | 'ios_guide'>('presets');
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Direct Text Command Fast Entry (Regex rule match, zero AI delay)
  const [commandText, setCommandText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<{
    amount: number;
    description: string;
    category: string;
    type: TransactionType;
    account: string;
  } | null>(null);

  // New Shortcut Form Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIcon, setNewIcon] = useState('⚡');
  const [newAmount, setNewAmount] = useState('');
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [newCategory, setNewCategory] = useState('Other');
  const [newAccount, setNewAccount] = useState('支付宝');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    localStorage.setItem('quick_shortcuts', JSON.stringify(shortcuts));
  }, [shortcuts]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleExecuteShortcut = (sc: QuickShortcut) => {
    onAddTransaction({
      amount: sc.amount,
      description: sc.description || sc.title,
      category: sc.category || 'Other',
      type: sc.type,
      date: new Date().toISOString().split('T')[0],
      ledgerId: sc.ledgerId || activeLedgerId,
      account: sc.account || '支付宝'
    });

    triggerToast(`⚡ 快捷卡片已成功记入：${sc.icon} ${sc.title} ${currencySymbol}${sc.amount}`);
  };

  const handleCreateShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmount);
    if (!amt || amt <= 0 || !newTitle.trim()) return;

    const item: QuickShortcut = {
      id: Date.now().toString(),
      title: newTitle.trim(),
      icon: newIcon || '⚡',
      amount: amt,
      type: newType,
      category: newCategory,
      account: newAccount,
      description: newDesc.trim() || newTitle.trim(),
      ledgerId: activeLedgerId
    };

    setShortcuts(prev => [item, ...prev]);
    setShowAddModal(false);
    setNewTitle('');
    setNewAmount('');
    setNewDesc('');
    triggerToast(`✨ 已新增快捷记账预设卡片：${item.title}`);
  };

  const handleDeleteShortcut = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShortcuts(prev => prev.filter(s => s.id !== id));
  };

  // Rule-based fast regex extract (No AI required!)
  const handleTextChange = (text: string) => {
    setCommandText(text);
    if (!text.trim()) {
      setParsedPreview(null);
      return;
    }

    // Extract first numeric value from text
    const matchAmt = text.match(/(\d+(\.\d{1,2})?)/);
    const amt = matchAmt ? parseFloat(matchAmt[1]) : 0;

    // Detect type (income vs expense)
    const isIncome = text.includes('收入') || text.includes('收到') || text.includes('发工资') || text.includes('报销') || text.includes('转入');
    const type: TransactionType = isIncome ? 'income' : 'expense';

    // Match Category
    let category = 'Other';
    if (text.includes('打车') || text.includes('滴滴') || text.includes('地铁') || text.includes('公交') || text.includes('加油')) {
      category = 'Transport';
    } else if (text.includes('吃') || text.includes('饭') || text.includes('外卖') || text.includes('咖啡') || text.includes('超市') || text.includes('水果')) {
      category = 'Food';
    } else if (text.includes('淘宝') || text.includes('京东') || text.includes('衣服') || text.includes('买')) {
      category = 'Shopping';
    } else if (text.includes('工资') || text.includes('奖金')) {
      category = 'Salary';
    }

    // Match Account
    let account = '支付宝';
    if (text.includes('微信')) {
      account = '微信支付';
    } else if (text.includes('支付宝') || text.includes('花呗')) {
      account = '支付宝';
    } else if (text.includes('银行') || text.includes('卡')) {
      account = '银行卡';
    } else if (text.includes('现金')) {
      account = '现金';
    } else if (text.includes('信用卡') || text.includes('刷卡')) {
      account = '信用卡';
    }

    // Clean description
    const desc = text.replace(/(\d+(\.\d{1,2})?)(元|块)?/, '').trim() || text;

    if (amt > 0) {
      setParsedPreview({
        amount: amt,
        description: desc || '快捷指令记账',
        category,
        type,
        account
      });
    } else {
      setParsedPreview(null);
    }
  };

  const handleConfirmFastEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedPreview || parsedPreview.amount <= 0) {
      triggerToast('⚠️ 请包含有效的数字金额（例如：咖啡 28元）');
      return;
    }

    onAddTransaction({
      amount: parsedPreview.amount,
      description: parsedPreview.description,
      category: parsedPreview.category,
      type: parsedPreview.type,
      date: new Date().toISOString().split('T')[0],
      ledgerId: activeLedgerId,
      account: parsedPreview.account
    });

    triggerToast(`✅ 已记入账本：${parsedPreview.description} ${currencySymbol}${parsedPreview.amount}`);
    setCommandText('');
    setParsedPreview(null);
  };

  // Generate URL Scheme for iOS Shortcuts
  const baseUrl = window.location.origin + window.location.pathname;
  const sampleUrl = `${baseUrl}?action=add&amount=28.5&desc=星巴克咖啡&category=Food&type=expense`;

  const copyUrlToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center space-x-2">
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <div className="p-2 rounded-xl text-white font-bold text-lg" style={{ backgroundColor: themeColor }}>
            ⚡
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <h3 className="font-bold text-slate-800 text-base">快捷指令记账</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">极速响应·零AI耗时</span>
            </div>
            <p className="text-xs text-slate-400">一键卡片记账 · 本地速配指令 · iOS 快捷指令联动</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
            ✕
          </button>
        )}
      </div>

      {/* Tab Switcher */}
      <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
        <button
          onClick={() => setActiveTab('presets')}
          className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'presets' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}
        >
          一键卡片记账
        </button>
        <button
          onClick={() => setActiveTab('fast_entry')}
          className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'fast_entry' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}
        >
          快速文本匹配
        </button>
        <button
          onClick={() => setActiveTab('ios_guide')}
          className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'ios_guide' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}
        >
          iOS 快捷指令/URL唤起
        </button>
      </div>

      {/* TAB 1: ONE-TAP PRESET SHORTCUTS */}
      {activeTab === 'presets' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">点击图标按钮，0.1秒快捷入账：</span>
            <button
              onClick={() => setShowAddModal(true)}
              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors"
              style={{ color: themeColor }}
            >
              + 自定义预设
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {shortcuts.map(sc => (
              <div
                key={sc.id}
                onClick={() => handleExecuteShortcut(sc)}
                className="group relative p-3.5 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-white hover:border-indigo-200 hover:shadow-md cursor-pointer transition-all flex flex-col justify-between active:scale-95"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl p-1.5 rounded-xl bg-white shadow-xs group-hover:scale-110 transition-transform">{sc.icon}</span>
                  <button
                    onClick={(e) => handleDeleteShortcut(sc.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-red-500 transition-all text-xs"
                    title="删除"
                  >
                    ✕
                  </button>
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 text-xs truncate">{sc.title}</h4>
                  <p className="text-xs font-extrabold mt-0.5" style={{ color: sc.type === 'expense' ? '#ef4444' : '#10b981' }}>
                    {sc.type === 'expense' ? '-' : '+'}{currencySymbol}{sc.amount}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Modal */}
          {showAddModal && (
            <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 animate-in zoom-in-95 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-800 text-sm">新增快捷预设卡片</h3>
                  <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
                </div>

                <form onSubmit={handleCreateShortcut} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-500 mb-1">名称</label>
                    <input
                      type="text"
                      placeholder="例如：瑞幸咖啡 / 滴滴打车"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 outline-none"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">图标 Emoji</label>
                      <input
                        type="text"
                        placeholder="☕"
                        value={newIcon}
                        onChange={(e) => setNewIcon(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 text-center text-lg outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">默认金额 ({currencySymbol})</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="28"
                        value={newAmount}
                        onChange={(e) => setNewAmount(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 font-bold outline-none"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-500 mb-1">类型</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as TransactionType)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="expense">支出</option>
                        <option value="income">收入</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-500 mb-1">分类</label>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                      >
                        {categories.map(c => (
                          <option key={c.name} value={c.name}>{c.icon} {c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">支出/关联账户</label>
                    <select
                      value={newAccount}
                      onChange={(e) => setNewAccount(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-medium"
                    >
                      {DEFAULT_ACCOUNTS.map(acc => (
                        <option key={acc.id} value={acc.name}>{acc.icon} {acc.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-500 mb-1">自动备注</label>
                    <input
                      type="text"
                      placeholder="咖啡/打车说明"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 outline-none"
                    />
                  </div>

                  <div className="flex space-x-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 py-2.5 rounded-xl font-bold bg-slate-100 text-slate-600 hover:bg-slate-200"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl font-bold text-white shadow-sm"
                      style={{ backgroundColor: themeColor }}
                    >
                      保存预设
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REGEX FAST TEXT ENTRY (0 AI Cost) */}
      {activeTab === 'fast_entry' && (
        <div className="space-y-4 animate-in fade-in">
          <form onSubmit={handleConfirmFastEntry} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">快捷输入/粘贴包含金额的文本：</label>
              <input
                type="text"
                value={commandText}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder="例如：微信支付25元滴滴打车、美团点外卖38.5元..."
                className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-100 outline-none font-medium"
              />
            </div>

            {/* Quick Suggestions */}
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="text-slate-400 self-center">试一试:</span>
              <button
                type="button"
                onClick={() => handleTextChange('滴滴打车花25元')}
                className="px-2 py-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                "滴滴打车花25元"
              </button>
              <button
                type="button"
                onClick={() => handleTextChange('麦当劳吃了38.5元')}
                className="px-2 py-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                "麦当劳吃了38.5元"
              </button>
              <button
                type="button"
                onClick={() => handleTextChange('收到工资12000元')}
                className="px-2 py-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                "收到工资12000元"
              </button>
            </div>

            {/* Live Parsing Preview Card */}
            {parsedPreview ? (
              <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-emerald-800">⚡ 本地精准提取成功：</span>
                  <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded-full font-bold">即刻确认</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-700">
                  <div>
                    <span className="font-bold">{parsedPreview.description}</span>
                    <span className="text-slate-400 ml-2">({parsedPreview.category})</span>
                  </div>
                  <span className="font-extrabold text-sm" style={{ color: parsedPreview.type === 'expense' ? '#ef4444' : '#10b981' }}>
                    {parsedPreview.type === 'expense' ? '-' : '+'}{currencySymbol}{parsedPreview.amount.toFixed(2)}
                  </span>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-sm active:scale-95 transition-all flex items-center justify-center space-x-1"
                  style={{ backgroundColor: themeColor }}
                >
                  <span>确认记入账本</span>
                  <span>({currencySymbol}{parsedPreview.amount.toFixed(2)})</span>
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={!commandText.trim()}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-sm active:scale-95 transition-all disabled:opacity-50"
                style={{ backgroundColor: themeColor }}
              >
                确认记入
              </button>
            )}
          </form>
        </div>
      )}

      {/* TAB 3: iOS SHORTCUTS & URL SCHEME GUIDE */}
      {activeTab === 'ios_guide' && (
        <div className="space-y-4 text-xs animate-in fade-in">
          <div 
            className="p-3 border rounded-xl space-y-1.5 transition-colors"
            style={{ backgroundColor: themeColor + '12', borderColor: themeColor + '30' }}
          >
            <h4 className="font-bold flex items-center space-x-1" style={{ color: themeColor }}>
              <span>🍎</span>
              <span>iOS 快捷指令 (Apple Shortcuts) 智能关联</span>
            </h4>
            <p className="text-[11px]" style={{ color: themeColor, opacity: 0.9 }}>
              使用手机“快捷指令”或链接参数唤起，可以自动弹出记账确认表单，无需等待 AI 解析！
            </p>
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700">关联唤起 URL 示例 (复制到 iOS 快捷指令中)：</label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={sampleUrl}
                className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono text-slate-600 truncate"
              />
              <button
                type="button"
                onClick={() => copyUrlToClipboard(sampleUrl)}
                className="px-3 py-2 rounded-xl font-bold text-white shadow-xs whitespace-nowrap active:scale-95 transition-all"
                style={{ backgroundColor: themeColor }}
              >
                {copiedLink ? '已复制 ✔' : '复制链接'}
              </button>
            </div>
          </div>

          <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50 space-y-2 text-slate-600 leading-relaxed">
            <h5 className="font-bold text-slate-800">📱 手机快捷指令工作流：</h5>
            <ol className="list-decimal list-inside space-y-1.5 pl-1">
              <li>手机截图或复制扣款文本。</li>
              <li>触发快捷指令（轻点手机背面或桌面小组件）。</li>
              <li>系统直接跳转并<strong>自动弹出记账表单页面</strong>，自动载入截图与金额。</li>
              <li>确认无误后点击“确认记入”，0.1 秒秒级入账！</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
