
import React from 'react';
import { Transaction, Category, Tag } from '../types';

interface Props {
  transaction: Transaction;
  currencySymbol: string;
  categories: Category[];
  allTags?: Tag[];
  ledgerName?: string;
  themeColor?: string;
  onDelete: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
}

export const TransactionCard: React.FC<Props> = ({ transaction, currencySymbol, categories, allTags, ledgerName, themeColor = '#4f46e5', onDelete, onEdit }) => {
  const isExpense = transaction.type === 'expense';
  
  const category = categories.find(c => c.name === transaction.category) || categories.find(c => c.name === 'Other');
  const color = category?.color || '#94a3b8';
  const icon = category?.icon || '📦';

  return (
    <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between mb-3 active:scale-[0.98] transition-all duration-150">
      <div className="flex items-center space-x-4 overflow-hidden">
        <div 
          className="w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xl shadow-sm"
          style={{ backgroundColor: color }}
        >
          {icon}
        </div>
        <div className="overflow-hidden">
          <h4 className="font-semibold text-slate-800 truncate">{transaction.description || transaction.category}</h4>
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">{transaction.category}</span>
            {transaction.account && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-medium border border-sky-100/80 inline-flex items-center space-x-0.5">
                <span>💳</span>
                <span>{transaction.account}</span>
              </span>
            )}
            {ledgerName && (
              <span 
                className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                style={{ backgroundColor: themeColor + '18', color: themeColor }}
              >
                {ledgerName}
              </span>
            )}
            {transaction.tags && transaction.tags.length > 0 && transaction.tags.map(tagName => {
              const tagObj = allTags?.find(t => t.name === tagName);
              const tagColor = tagObj?.color || '#6366f1';
              return (
                <span
                  key={tagName}
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full inline-flex items-center space-x-0.5"
                  style={{ backgroundColor: tagColor + '1a', color: tagColor }}
                >
                  <span>🏷️</span>
                  <span>{tagName}</span>
                </span>
              );
            })}
            <p className="text-[10px] text-slate-400">{new Date(transaction.date).toLocaleDateString()}</p>
          </div>
        </div>
      </div>
      <div className="text-right flex items-center space-x-2 ml-2">
        <span className={`font-bold whitespace-nowrap ${isExpense ? 'text-red-500' : 'text-emerald-500'}`}>
          {isExpense ? '-' : '+'}{currencySymbol}{transaction.amount.toFixed(2)}
        </span>
        <div className="flex flex-col space-y-1">
          <button 
            onClick={() => onEdit(transaction)}
            className="text-slate-300 hover:text-indigo-500 p-1 transition-colors"
            title="编辑"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
            </svg>
          </button>
          <button 
            onClick={() => onDelete(transaction.id)}
            className="text-slate-300 hover:text-red-400 p-1 transition-colors"
            title="删除"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
