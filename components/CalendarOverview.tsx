import React, { useState, useMemo } from 'react';
import { Transaction, Category, Ledger } from '../types';
import { TransactionCard } from './TransactionCard';

interface Props {
  transactions: Transaction[];
  currencySymbol: string;
  themeColor: string;
  categories: Category[];
  ledgers: Ledger[];
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (transaction: Transaction) => void;
  formatValue: (num: number) => string;
}

export const CalendarOverview: React.FC<Props> = ({
  transactions,
  currencySymbol,
  themeColor,
  categories,
  ledgers,
  onDeleteTransaction,
  onEditTransaction,
  formatValue,
}) => {
  const today = new Date();
  const [viewDate, setViewDate] = useState<Date>(new Date(today.getFullYear(), today.getMonth(), 1));
  
  // Selected date key YYYY-MM-DD
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-11

  // Handle month navigation
  const prevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  const jumpToToday = () => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDateKey(todayKey);
  };

  // Build daily transaction aggregation map
  const dailyDataMap = useMemo(() => {
    const map: Record<string, { income: number; expense: number; balance: number; list: Transaction[] }> = {};

    transactions.forEach(t => {
      const d = new Date(t.date);
      const yKey = d.getFullYear();
      const mKey = String(d.getMonth() + 1).padStart(2, '0');
      const dKey = String(d.getDate()).padStart(2, '0');
      const key = `${yKey}-${mKey}-${dKey}`;

      if (!map[key]) {
        map[key] = { income: 0, expense: 0, balance: 0, list: [] };
      }

      if (t.type === 'income') {
        map[key].income += t.amount;
      } else {
        map[key].expense += t.amount;
      }
      map[key].balance = map[key].income - map[key].expense;
      map[key].list.push(t);
    });

    return map;
  }, [transactions]);

  // Current view month statistics
  const monthStats = useMemo(() => {
    let income = 0;
    let expense = 0;

    transactions.forEach(t => {
      const d = new Date(t.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        if (t.type === 'income') income += t.amount;
        else expense += t.amount;
      }
    });

    return {
      income,
      expense,
      balance: income - expense
    };
  }, [transactions, year, month]);

  // Calendar days generation
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = (() => {
    const day = new Date(year, month, 1).getDay(); // 0 is Sun
    return day === 0 ? 6 : day - 1; // Mon=0 ... Sun=6
  })();

  const calendarDays = useMemo(() => {
    const days: Array<{ dateNum: number; dateKey: string; isCurrentMonth: boolean }> = [];

    // Empty padding for offset
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push({ dateNum: 0, dateKey: `pad-${i}`, isCurrentMonth: false });
    }

    // Days of current month
    for (let day = 1; day <= daysInMonth; day++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      const dateKey = `${year}-${mStr}-${dStr}`;
      days.push({ dateNum: day, dateKey, isCurrentMonth: true });
    }

    return days;
  }, [year, month, daysInMonth, firstDayOfWeek]);

  // Ledger lookup helper
  const getLedgerName = (ledgerId: string) => {
    return ledgers.find(l => l.id === ledgerId)?.name || '';
  };

  // Selected day data
  const selectedDayData = dailyDataMap[selectedDateKey] || { income: 0, expense: 0, balance: 0, list: [] };
  const [sYear, sMonth, sDay] = selectedDateKey.split('-').map(Number);

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      {/* Title & Month Navigation Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">日历总览</h2>
          <p className="text-xs text-slate-400 mt-0.5">以日历形式查看每日收支与结余</p>
        </div>

        <button
          onClick={jumpToToday}
          className="text-xs px-3 py-1.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
        >
          回到今天
        </button>
      </div>

      {/* Month Navigator & Summary Banner */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <button
            onClick={prevMonth}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <span className="text-base font-extrabold text-slate-800">
            {year}年 {month + 1}月
          </span>

          <button
            onClick={nextMonth}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Month Summary Metrics */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
          <div className="bg-slate-50 p-2 rounded-2xl">
            <span className="text-[10px] text-slate-400 block font-medium">当月收入</span>
            <span className="text-xs font-bold text-emerald-600 truncate block mt-0.5">
              +{formatValue(monthStats.income)}
            </span>
          </div>
          <div className="bg-slate-50 p-2 rounded-2xl">
            <span className="text-[10px] text-slate-400 block font-medium">当月支出</span>
            <span className="text-xs font-bold text-rose-600 truncate block mt-0.5">
              -{formatValue(monthStats.expense)}
            </span>
          </div>
          <div className="bg-slate-50 p-2 rounded-2xl">
            <span className="text-[10px] text-slate-400 block font-medium">当月结余</span>
            <span
              className={`text-xs font-bold truncate block mt-0.5 ${
                monthStats.balance >= 0 ? 'text-slate-800' : 'text-amber-600'
              }`}
            >
              {formatValue(monthStats.balance)}
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Grid Container */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-2">
        {/* Day of Week Header */}
        <div className="grid grid-cols-7 gap-1 text-center font-bold text-xs text-slate-400 pb-1 border-b border-slate-100">
          <span>一</span>
          <span>二</span>
          <span>三</span>
          <span>四</span>
          <span>五</span>
          <span className="text-amber-500">六</span>
          <span className="text-amber-500">日</span>
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((item, idx) => {
            if (!item.isCurrentMonth) {
              return <div key={`empty-${idx}`} className="h-14 bg-slate-50/50 rounded-xl" />;
            }

            const dayData = dailyDataMap[item.dateKey];
            const isSelected = selectedDateKey === item.dateKey;
            const isToday = item.dateKey === todayKey;
            const hasData = dayData && dayData.list.length > 0;

            return (
              <button
                key={item.dateKey}
                onClick={() => setSelectedDateKey(item.dateKey)}
                className={`h-14 p-1 rounded-xl flex flex-col justify-between items-center transition-all border ${
                  isSelected
                    ? 'ring-2 ring-offset-1 border-slate-800 shadow-sm'
                    : 'border-slate-100 bg-white hover:bg-slate-50'
                }`}
                style={{
                  '--tw-ring-color': themeColor,
                  backgroundColor: isSelected ? themeColor + '15' : isToday ? themeColor + '10' : undefined,
                  borderColor: isSelected ? themeColor : isToday ? themeColor + '50' : undefined,
                } as any}
              >
                {/* Date Number Badge */}
                <span
                  className={`text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full ${
                    isSelected
                      ? 'text-slate-900 font-extrabold'
                      : 'text-slate-700'
                  }`}
                  style={{
                    backgroundColor: isToday ? themeColor : undefined,
                    color: isToday ? '#ffffff' : undefined,
                  }}
                >
                  {item.dateNum}
                </span>

                {/* Daily Net Balance / Activity Display */}
                {hasData ? (
                  <div className="w-full text-center leading-tight">
                    <span
                      className={`text-[9px] font-bold block truncate max-w-full px-0.5 ${
                        dayData.balance > 0
                          ? 'text-emerald-600'
                          : dayData.balance < 0
                          ? 'text-rose-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {dayData.balance > 0 ? '+' : ''}
                      {Math.abs(dayData.balance) >= 1000
                        ? `${(dayData.balance / 1000).toFixed(1)}k`
                        : dayData.balance.toFixed(0)}
                    </span>
                  </div>
                ) : (
                  <span className="text-[9px] text-slate-300 font-normal">--</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Transaction Details Section */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <span className="text-base">📅</span>
            <h3 className="font-bold text-slate-800 text-sm">
              {sYear}年{sMonth}月{sDay}日 收支明细
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            {selectedDayData.list.length} 笔交易
          </span>
        </div>

        {/* Selected Day Summary Bar */}
        <div className="flex justify-around items-center p-2.5 bg-slate-50 rounded-2xl text-xs font-medium">
          <div className="text-slate-600">
            收入: <span className="font-bold text-emerald-600">+{currencySymbol}{selectedDayData.income.toFixed(2)}</span>
          </div>
          <div className="text-slate-300">|</div>
          <div className="text-slate-600">
            支出: <span className="font-bold text-rose-600">-{currencySymbol}{selectedDayData.expense.toFixed(2)}</span>
          </div>
          <div className="text-slate-300">|</div>
          <div className="text-slate-600">
            结余: <span className={`font-bold ${selectedDayData.balance >= 0 ? 'text-slate-800' : 'text-amber-600'}`}>{currencySymbol}{selectedDayData.balance.toFixed(2)}</span>
          </div>
        </div>

        {/* Selected Day Transactions List */}
        {selectedDayData.list.length > 0 ? (
          <div className="space-y-2 pt-1">
            {selectedDayData.list.map(tx => (
              <TransactionCard
                key={tx.id}
                transaction={tx}
                currencySymbol={currencySymbol}
                categories={categories}
                ledgerName={getLedgerName(tx.ledgerId)}
                onDelete={onDeleteTransaction}
                onEdit={onEditTransaction}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-slate-400 space-y-1">
            <p className="text-2xl">☕</p>
            <p className="text-xs">该日无记账数据，生活悠闲自在~</p>
          </div>
        )}
      </div>
    </div>
  );
};
