'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Mic, Trash2, Maximize2, Minimize2, PackageSearch, ShieldCheck } from 'lucide-react';

const quickPrompts = [
  'বাংলায় menu দেখাও',
  'Show me food under ৳300',
  'আজ কী খেতে পারি?',
  'Recommend a popular item',
];

const welcome = {
  role: 'assistant',
  content: 'আসসালামু আলাইকুম! আমি Orderly AI। 😊 বাংলায়, Banglish-এ অথবা English-এ লিখুন—menu, price বা খাবারের recommendation নিয়ে সাহায্য করব।',
};

export default function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([welcome]);
  const [loading, setLoading] = useState(false);
  const [showOrder, setShowOrder] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [orderResult, setOrderResult] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, orderResult]);

  async function sendMessage(text = message) {
    const content = text.trim();
    if (!content || loading) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: content, history: next.slice(-9, -1) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Request failed');
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'assistant', content: error.message || 'Sorry, connection failed. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  }

  function voiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'এই browser-এ voice input support নেই। Chrome/Edge-এ microphone permission দিয়ে চেষ্টা করুন।' }]);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'bn-BD';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => setMessage(event.results[0][0].transcript);
    recognition.onerror = () => setMessages((prev) => [...prev, { role: 'assistant', content: 'Voice input পাওয়া যায়নি। Microphone permission চেক করুন।' }]);
    recognition.start();
  }

  async function trackOrder(event) {
    event.preventDefault();
    setOrderResult('Checking...');
    try {
      const response = await fetch('/api/ai-chat/order-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Order not found');
      const statusLabels = {
        pending: 'Pending / অপেক্ষমাণ',
        confirmed: 'Confirmed / নিশ্চিত',
        cancelled: 'Cancelled / বাতিল',
        completed: 'Completed / সম্পন্ন',
      };
      setOrderResult(`Order: ${data.order.orderId}\nStatus: ${statusLabels[data.order.status] || data.order.status}\nTotal: ৳${data.order.total}`);
    } catch (error) {
      setOrderResult(error.message || 'Order status যাচাই করা যাচ্ছে না।');
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} aria-label="Open Orderly AI" className="fixed bottom-5 right-5 z-[100] flex h-16 w-16 items-center justify-center rounded-full bg-orange-500 text-white shadow-xl transition hover:scale-105 hover:bg-orange-600">
        <Bot size={28} />
        <span className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
      </button>
    );
  }

  return (
    <section aria-label="Orderly AI Assistant" className={`fixed z-[100] flex flex-col overflow-hidden border border-orange-100 bg-white shadow-2xl ${expanded ? 'inset-2 rounded-2xl sm:inset-5' : 'inset-x-2 bottom-2 top-16 rounded-3xl sm:inset-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[600px] sm:w-[430px]'}`}>
      <header className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-orange-500 to-orange-400 px-4 py-4 text-white">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20"><Bot size={25} /><span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-orange-500 bg-emerald-400" /></div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">Orderly AI</h2><span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">AI Assistant</span></div><p className="text-xs text-white/90">Food Recommendation + Support</p></div>
        <button onClick={() => { setMessages([welcome]); setOrderResult(''); }} aria-label="Clear chat" className="rounded-lg p-1.5 hover:bg-white/20"><Trash2 size={17} /></button>
        <button onClick={() => setExpanded(!expanded)} aria-label="Expand or minimize" className="hidden rounded-lg p-1.5 hover:bg-white/20 sm:block">{expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
        <button onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-lg p-1.5 hover:bg-white/20"><X size={21} /></button>
      </header>

      <div className="flex shrink-0 items-center gap-2 border-b border-orange-100 bg-orange-50/60 px-4 py-2.5 text-xs text-slate-600">
        <span className="flex-1">● Online support</span>
        <button onClick={() => setShowOrder(!showOrder)} className="font-semibold text-orange-600 hover:underline"><PackageSearch className="mr-1 inline" size={14} />Order status</button>
      </div>

      {showOrder && <form onSubmit={trackOrder} className="shrink-0 space-y-2 border-b bg-white p-3">
        <p className="text-sm font-semibold text-slate-800">Track your order / অর্ডার দেখুন</p>
        <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="Order ID (checkout response)" required maxLength={100} className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-orange-400" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Order-এর সময় দেওয়া phone number" required maxLength={30} className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-orange-400" />
        <button type="submit" className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white">Check status / যাচাই</button>
        {orderResult && <p aria-live="polite" className="whitespace-pre-line break-words text-sm text-slate-700">{orderResult}</p>}
      </form>}

      <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto bg-[#fffdfa] p-4">
        {messages.map((item, index) => <div key={`${index}-${item.role}`} className={`flex gap-2 ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          {item.role === 'assistant' && <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white"><Bot size={17} /></div>}
          <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-3 text-sm leading-6 ${item.role === 'user' ? 'rounded-br-sm bg-orange-500 text-white' : 'rounded-bl-sm border border-slate-100 bg-white text-slate-800 shadow-sm'}`}>{item.content}</div>
        </div>)}
        {loading && <div className="text-sm text-slate-500">Orderly AI is typing… / উত্তর তৈরি হচ্ছে…</div>}
        <div ref={endRef} />
      </div>

      <div className="flex shrink-0 gap-2 overflow-x-auto border-t bg-white px-3 py-2.5">
        {quickPrompts.map((prompt) => <button key={prompt} onClick={() => sendMessage(prompt)} disabled={loading} className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-orange-300 hover:bg-orange-50">{prompt}</button>)}
      </div>

      <form onSubmit={(event) => { event.preventDefault(); sendMessage(); }} className="shrink-0 bg-white px-3 pb-3">
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-orange-300">
          <button type="button" onClick={voiceInput} aria-label="Voice input" className="rounded-xl p-2 text-slate-500 hover:bg-orange-50 hover:text-orange-600"><Mic size={19} /></button>
          <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="মেসেজ লিখুন / Type a message..." maxLength={1000} className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400" />
          <button type="submit" disabled={!message.trim() || loading} aria-label="Send message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-400 text-white hover:bg-orange-500 disabled:opacity-50"><Send size={18} /></button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 px-1 text-[10px] text-slate-400"><span className="flex items-center gap-1"><ShieldCheck size={12} className="text-emerald-500" />AI-powered support</span><span>Bangla + English</span></div>
      </form>
    </section>
  );
}
