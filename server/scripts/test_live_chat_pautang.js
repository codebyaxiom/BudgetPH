import axios from 'axios';

async function testLiveAiChat() {
  try {
    console.log('📡 Sending prompt to live backend /api/ai/message...');
    const res = await axios.post('http://localhost:5000/api/ai/message', {
      message: 'umutang sakin ang pinsan ko na si jimmy babayaran niya ito ng susunod na bwan ika 30 na araw 1000 and kanyang hiniram.',
      channel: 'general',
      lang: 'tl'
    });

    console.log('\n--- AI RESPONSE ---');
    console.log(res.data.message);
    console.log('\n--- ACTION RECEIPT ---');
    console.log(res.data.action_receipt);
    console.log('\n--- ENGINE / MODEL ---');
    console.log(`${res.data.engine} (${res.data.model})`);

  } catch (err) {
    console.error('Chat error:', err.response?.data || err.message);
  }
}

testLiveAiChat();
