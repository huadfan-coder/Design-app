
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction } from "../types";

const getAiClient = () => {
  const apiKey = typeof process !== 'undefined' && process.env ? (process.env.API_KEY || process.env.GEMINI_API_KEY || '') : '';
  return new GoogleGenAI({ apiKey: apiKey || 'DUMMY_KEY_FOR_INIT' });
};

export const analyzeSpending = async (transactions: Transaction[]) => {
  const model = 'gemini-3-flash-preview';
  
  const prompt = `Analyze these recent financial transactions and provide 3 short, actionable insights or tips in Chinese. 
  Transactions: ${JSON.stringify(transactions.slice(-10))}`;

  try {
    const response = await getAiClient().models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: "你是一个专业的中文理财助手。你的建议应该简洁、专业、且鼓励用户。",
        temperature: 0.7,
      },
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "暂时无法获取AI建议，请稍后再试。";
  }
};

export const smartCategorize = async (text: string): Promise<{ category: string; type: 'income' | 'expense'; amount?: number }> => {
  const model = 'gemini-3-flash-preview';
  
  const response = await getAiClient().models.generateContent({
    model,
    contents: `根据以下描述，提取交易金额、判断是收入还是支出，并从[Food, Transport, Shopping, Entertainment, Health, Housing, Salary, Freelance, Investment, Other]中选择一个最合适的分类。
    描述: "${text}"`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['income', 'expense'] },
          amount: { type: Type.NUMBER },
        },
        required: ['category', 'type'],
      },
    },
  });

  return JSON.parse(response.text || '{}');
};

export const scanInvoice = async (base64Image: string): Promise<{ category: string; type: 'income' | 'expense'; amount: number; description: string; date?: string }> => {
  return scanScreenshot(base64Image, 'image/jpeg');
};

export const scanScreenshot = async (
  base64Data: string, 
  mimeType: string = 'image/png'
): Promise<{ 
  category: string; 
  type: 'income' | 'expense'; 
  amount: number; 
  description: string; 
  date: string;
  paymentMethod?: string;
}> => {
  const model = 'gemini-3-flash-preview';
  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const today = new Date().toISOString().split('T')[0];
  
  const response = await getAiClient().models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || "image/png",
            data: cleanBase64
          }
        },
        {
          text: `请仔细分析这张交易截图（如微信支付凭证/支付宝账单/银行扣款通知/电子发票/订单详情/小票）。
提取以下信息：
1. amount: 交易金额（正数数字，如28.50）
2. description: 商户名称、收款人或消费说明（如"瑞幸咖啡"、"滴滴出行"、"转账给张三"、"美团外卖"）
3. category: 从 [Food, Transport, Shopping, Entertainment, Health, Housing, Salary, Freelance, Investment, Gift, Other] 中选择最适合的一个
4. type: "expense" (支出/扣款/付款/消费) 或 "income" (收入/收款/退款)
5. date: 交易日期，格式为 YYYY-MM-DD。若截图中没有明确年份则使用今年(${today.split('-')[0]})。若完全没有日期则返回 "${today}"
6. paymentMethod: 支付方式（如 "微信支付"、"支付宝"、"招商银行"、"信用卡" 等）

请严格返回符合JSON Schema格式的数据。`
        }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          description: { type: Type.STRING },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['expense', 'income'] },
          date: { type: Type.STRING, description: "YYYY-MM-DD format" },
          paymentMethod: { type: Type.STRING }
        },
        required: ['amount', 'description', 'category', 'type', 'date']
      }
    }
  });

  return JSON.parse(response.text || '{}');
};

export const parseQuickCommand = async (commandText: string): Promise<{
  amount: number;
  description: string;
  category: string;
  type: 'income' | 'expense';
  date: string;
}> => {
  const model = 'gemini-3-flash-preview';
  const today = new Date().toISOString().split('T')[0];

  const response = await getAiClient().models.generateContent({
    model,
    contents: `请解析以下快捷指令文本或口语记账指令，提取账单数据：
文本: "${commandText}"

提取规则：
1. amount: 提取数字金额（正数）
2. description: 提取商户/备注/用途描述（如未明确则用"快捷记账"）
3. category: 从 [Food, Transport, Shopping, Entertainment, Health, Housing, Salary, Freelance, Investment, Gift, Other] 中选择最匹配的一项
4. type: "expense" 或 "income"
5. date: 默认返回 "${today}"，除非文本明确包含特定日期（如"昨天"、"前天"、"8月1日"等）

请严格以JSON格式返回。`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          description: { type: Type.STRING },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['expense', 'income'] },
          date: { type: Type.STRING }
        },
        required: ['amount', 'description', 'category', 'type', 'date']
      }
    }
  });

  return JSON.parse(response.text || '{}');
};
