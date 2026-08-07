import React, { useState, useEffect } from 'react';
import { Category, Ledger, QuickShortcut, TransactionType } from '../types';
import { parseQuickCommand } from '../services/geminiService';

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

const DEFAULT_PRESET_SHORTCUTS: QuickShortcut[] = [
  { id: '1', title: '瑞幸咖啡', icon: '☕', amount: 28, type: 'expense', category: 'Food', description: '美式/拿铁咖啡' },
  { id: '2', title: '滴滴打车', icon: '🚕', amount: 25, type: 'expense', category: 'Transport', description: '日常打车出行' },
  { id: '3', title: '美团午餐', icon: '🍱', amount: 35, type: 'expense', category: 'Food', description: '工作日午餐外卖' },
  { id: '4', title: '超市买菜', icon: '🛒', amount: 100, type: 'expense', category: 'Shopping', description: '生鲜水果零食' },
  { id: '5', title: '加油站', icon: '⛽', amount: 200, type: 'expense', category: 'Transport', description: '汽车加油' },
  { id: '6', title: '月度工资', icon: '💰', amount: 12000, type: 'income', category: 'Salary', description: '薪资发放' },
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

  const [activeTab, setActiveTab] = useState<'presets' | 'ios_guide' | 'command'>('presets');
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Command Input
  const [commandText, setCommandText] = useState('');
  const [isParsingCommand, setIsParsingCommand] = useState(false);

  // New Shortcut Modal/Form
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIcon, setNewIcon] = useState('⚡');
  const [newAmount, setNewAmount] = useState('');
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [newCategory, setNewCategory] = useState('Other');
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
      ledgerId: sc.ledgerId || activeLedgerId
    });

    triggerToast(`⚡ 成功执行快捷记账：${sc.icon} ${sc.title} ${currencySymbol}${sc.amount}`);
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
      description: newDesc.trim() || newTitle.trim(),
      ledgerId: activeLedgerId
    };

    setShortcuts(prev => [item, ...prev]);
    setShowAddModal(false);
    setNewTitle('');
    setNewAmount('');
    setNewDesc('');
    triggerToast(`✨ 已创建快捷预设按钮：${item.title}`);
  };

  const handleDeleteShortcut = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShortcuts(prev => prev.filter(s => s.id !== id));
  };

  const handleParseCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandText.trim()) return;

    setIsParsingCommand(true);
    try {
      const parsed = await parseQuickCommand(commandText);
      onAddTransaction({
        amount: parsed.amount,
        description: parsed.description || commandText,
        category: parsed.category || 'Other',
        type: parsed.type || 'expense',
        date: parsed.date || new Date().toISOString().split('T')[0],
        ledgerId: activeLedgerId
      });

      triggerToast(`✅ 已解析并记录：${parsed.description} ${currencySymbol}${parsed.amount}`);
      setCommandText('');
    } catch (err) {
      console.error(err);
      triggerToast('❌ 快捷指令解析失败，请检查文本是否包含有效金额');
    } finally {
      setIsParsingCommand(false);
    }
  };

  // Generate URL Scheme / Link for iOS Shortcuts
  const baseUrl = window.location.origin + window.location.pathname;
  const sampleUrl = `${baseUrl}?action=add&amount=28.5&desc=星巴克拿铁&category=Food&type=expense`;

  const copyUrlToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full text-xs font-bold shadow-xl animate-in fade-in slide-in-from-top-2 flex items-center space-x-2">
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
            <h3 className="font-bold text-slate-800 text-base">快捷指令记账</h3>
            <p className="text-xs text-slate-400">一键预设记账 · iOS 快捷指令联动 · 自然语言指令</p>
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
          一键点按记账
        </button>
        <button
          onClick={() => setActiveTab('command')}
          className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'command' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}
        >
          快捷指令文本
        </button>
        <button
          onClick={() => setActiveTab('ios_guide')}
          className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'ios_guide' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500'}`}
        >
          iOS 快捷指令配置
        </button>
      </div>

      {/* TAB 1: ONE-TAP PRESET SHORTCUTS */}
      {activeTab === 'presets' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">点击图标按钮，0.1秒快速记一笔：</span>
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

          {/* Create Preset Form Modal */}
          {showAddModal && (
            <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-4 animate-in zoom-in-95 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-800 text-sm">新增快捷预设按钮</h3>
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
                    <label className="block font-bold text-slate-500 mb-1">自动备注</label>
                    <input
                      type="text"
                      placeholder="美式咖啡"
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

      {/* TAB 2: COMMAND TEXT INPUT */}
      {activeTab === 'command' && (
        <div className="space-y-4 animate-in fade-in">
          <form onSubmit={handleParseCommand} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">输入快捷口语指令，AI 自动提取：</label>
              <textarea
                rows={3}
                value={commandText}
                onChange={(e) => setCommandText(e.target.value)}
                placeholder="例如：微信支付45.8元买咖啡、昨天打了滴滴25元、收到工资15000元..."
                className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-100 outline-none"
              />
            </div>

            <div className="flex justify-between items-center">
              <div className="flex space-x-1 overflow-x-auto text-[10px]">
                <button
                  type="button"
                  onClick={() => setCommandText('打车花25元')}
                  className="px-2 py-1 rounded bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  "打车花25元"
                </button>
                <button
                  type="button"
                  onClick={() => setCommandText('麦当劳吃了38.5元')}
                  className="px-2 py-1 rounded bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  "麦当劳吃了38.5元"
                </button>
              </div>

              <button
                type="submit"
                disabled={isParsingCommand || !commandText.trim()}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm active:scale-95 transition-all disabled:opacity-50"
                style={{ backgroundColor: themeColor }}
              >
                {isParsingCommand ? '解析中...' : '解析记账 ⚡'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: iOS SHORTCUTS & URL SCHEME GUIDE */}
      {activeTab === 'ios_guide' && (
        <div className="space-y-4 text-xs animate-in fade-in">
          <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl space-y-1.5">
            <h4 className="font-bold text-indigo-900 flex items-center space-x-1">
              <span>🍎</span>
              <span>iOS 快捷指令 (Apple Shortcuts) & Siri 联动</span>
            </h4>
            <p className="text-indigo-700 text-[11px]">
              你可以使用 iPhone 的“快捷指令”App，创建 Siri 语音记账、手机背面双击轻点记账、或锁屏快捷组件！
            </p>
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700">专属快捷唤起 URL 链接 (可填入 iOS 快捷指令中)：</label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={sampleUrl}
                className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono text-slate-600 truncate"
              />
              <button
                onClick={() => copyUrlToClipboard(sampleUrl)}
                className="px-3 py-2 rounded-xl font-bold text-white shadow-xs whitespace-nowrap active:scale-95 transition-all"
                style={{ backgroundColor: themeColor }}
              >
                {copiedLink ? '已复制 ✔' : '复制链接'}
              </button>
            </div>
          </div>

          <div className="border border-slate-100 rounded-xl p-3.5 bg-slate-50 space-y-2.5">
            <h5 className="font-bold text-slate-800">📱 三步快速配置教程：</h5>
            <ol className="list-decimal list-inside space-y-2 text-slate-600 pl-1 leading-relaxed">
              <li>打开 iPhone 上的 <strong>“快捷指令” (Shortcuts) App</strong>，点击右上角 “+” 新建。</li>
              <li>搜索并添加动作 <strong>“打开 URL” (Open URL)</strong>，将上方复制的 URL 粘贴填入。</li>
              <li>
                设置快捷指令名称（例如 <code>快捷记账</code>）。之后你可以直接对 Siri 说：
                <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-bold text-indigo-600 ml-1">
                  “嘿 Siri，快捷记账”
                </span>
                ，或在系统设置 -&gt; 辅助功能 -&gt; 触控 -&gt; 轻点背面 中绑定！
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
