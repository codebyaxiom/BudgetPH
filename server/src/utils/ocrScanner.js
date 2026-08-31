import { createWorker } from 'tesseract.js';

let workerPromise = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await createWorker('eng');
      return worker;
    })();
  }
  return workerPromise;
}

/**
 * Extracts OCR text and detected entities from base64 image data URL
 * @param {string} base64DataUrl
 * @returns {Promise<{ rawText: string, detectedTitle: string, detectedPrices: number[], summary: string }>}
 */
export async function scanImageWithOcr(base64DataUrl) {
  if (!base64DataUrl || typeof base64DataUrl !== 'string') {
    return { rawText: '', detectedTitle: '', detectedPrices: [], summary: '' };
  }

  try {
    // Extract base64 payload
    const matches = base64DataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    const buffer = matches ? Buffer.from(matches[2], 'base64') : Buffer.from(base64DataUrl, 'base64');

    const worker = await getWorker();
    const result = await worker.recognize(buffer);
    const rawText = (result?.data?.text || '').trim();

    if (!rawText) {
      return { rawText: '', detectedTitle: '', detectedPrices: [], summary: '' };
    }

    // Clean lines
    const lines = rawText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 2 && !l.match(/^[0-9:]+\s*[APMapm\s@%]+$/));

    // Extract prices matching ₱, P, or standard numeric amounts
    const priceRegex = /(?:[₱P]|Php|PHP)\s*([0-9,]+(?:\.[0-9]{2})?)/gi;
    const detectedPrices = [];
    let pMatch;
    while ((pMatch = priceRegex.exec(rawText)) !== null) {
      const val = parseFloat(pMatch[1].replace(/,/g, ''));
      if (!isNaN(val) && val > 0 && !detectedPrices.includes(val)) {
        detectedPrices.push(val);
      }
    }

    // Find likely title line (e.g. "115 in 1 Multifunctional Screwdriver Set" or "Meralco" or "Electricity Bill")
    let detectedTitle = '';
    const titleCandidates = lines.filter(l => 
      l.length > 5 && 
      !l.toLowerCase().includes('free shipping') && 
      !l.toLowerCase().includes('voucher') &&
      !l.toLowerCase().includes('recently viewed') &&
      !l.toLowerCase().includes('cash on delivery') &&
      !l.toLowerCase().includes('protection for')
    );

    if (titleCandidates.length > 0) {
      detectedTitle = titleCandidates[0];
    }

    const summary = `Extracted Text from User Image: "${rawText.substring(0, 300)}..." | Detected Prices: [${detectedPrices.map(p => `₱${p}`).join(', ')}] | Title Candidate: "${detectedTitle}"`;

    return {
      rawText,
      detectedTitle,
      detectedPrices,
      summary
    };
  } catch (err) {
    console.warn('OCR Scan Warning:', err.message);
    return { rawText: '', detectedTitle: '', detectedPrices: [], summary: '' };
  }
}
