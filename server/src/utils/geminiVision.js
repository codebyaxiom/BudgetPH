import axios from 'axios';

/**
 * Calls Google Gemini Vision API to analyze image receipts, bills, and online shopping carts
 * @param {string} base64DataUrl - Base64 image payload (e.g. data:image/png;base64,...)
 * @param {string} userMessage - The user prompt
 * @param {string} apiKey - Gemini API Key (optional, defaults to process.env.GEMINI_API_KEY)
 * @returns {Promise<{ success: boolean, model: string, resultText: string, structuredData?: any }>}
 */
export async function analyzeImageWithGemini(base64DataUrl, userMessage = '', apiKey = '') {
  const geminiKey = (apiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return { success: false, error: 'No GEMINI_API_KEY configured' };
  }

  try {
    const matches = base64DataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    const mimeType = matches ? matches[1] : 'image/png';
    const base64Data = matches ? matches[2] : base64DataUrl;

    const models = ['gemini-3.6-flash', 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];
    let lastError = null;

    for (const mName of models) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${mName}:generateContent?key=${geminiKey}`;

        const prompt = `You are the Vision & OCR Intelligence module for BudgetPH, an intelligent Filipino fintech assistant.
Examine this image carefully (which is a screenshot from Shopee/Lazada/TikTok Shop, a utility bill like Meralco/Maynilad, a store receipt, or a handwritten utang/pautang list).

Extract the following information:
1. Product / Biller / Person Name (Clean, concise name)
2. Final Active Selling Price in PHP (Pay attention to Flash Sale / Red Discount banners vs original prices)
3. Due Date or Transaction Date (if applicable)
4. Category (food, utilities, shopping, gadgets, debt, etc.)
5. Intent Type: ('wishlist_want' if online shopping item, 'utility_bill' if electric/water bill, 'expense_receipt' if grocery/restaurant receipt, 'pautang_receivable' if lending money, 'utang_payable' if loan)

Return your findings in this JSON format:
{
  "item_name": "...",
  "price": 394.73,
  "original_price": 1699.00,
  "category": "...",
  "intent_type": "wishlist_want",
  "summary": "...",
  "taglish_explanation": "..."
}

User Note: "${userMessage}"`;

        const payload = {
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data
                  }
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            response_mime_type: 'application/json'
          }
        };

        const response = await axios.post(endpoint, payload, {
          headers: { 'Content-Type': 'application/json' },
          timeout: 20000
        });

        const candidate = response.data?.candidates?.[0];
        const textOutput = candidate?.content?.parts?.[0]?.text;
        if (!textOutput) continue;

        let parsed = null;
        try {
          parsed = JSON.parse(textOutput);
        } catch (e) {
          parsed = null;
        }

        return {
          success: true,
          model: `Google Gemini (${mName})`,
          resultText: textOutput,
          structuredData: parsed
        };
      } catch (mErr) {
        lastError = mErr.response?.data?.error?.message || mErr.message;
        console.warn(`Gemini model ${mName} failed:`, lastError);
      }
    }

    return { success: false, error: lastError || 'All Gemini models failed' };
  } catch (err) {
    const errorDetails = err.response?.data?.error?.message || err.message;
    console.warn('Gemini Vision Exception:', errorDetails);
    return { success: false, error: errorDetails };
  }
}
