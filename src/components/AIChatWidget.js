'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot, X, Send, Mic, Trash2, Maximize2, Minimize2,
  PackageSearch, ShieldCheck, ShoppingCart, ArrowRight, Plus, Check
} from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { useLanguage } from '@/components/provider/languageproviders';
import { getFinalPrice, hasDiscount } from '@/lib/pricing';

// The welcome text is filled in at render time (t('chatWelcome')), so it
// follows the selected language.
const welcome = {
  role: 'assistant',
  content: '',
  isWelcome: true,
  products: [],
};

function formatText(text = '') {
  // Remove Markdown table separators and convert table cells to readable text.
  return text
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/gm, '')
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        return trimmed
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim())
          .filter(Boolean)
          .join('  •  ');
      }
      return line
        .replace(/^\s*[-*]\s+/, '• ')
        .replace(/^\s*\d+\.\s+/, '• ')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '$1')
        .replace(/`([^`]+)`/g, '$1');
    })
    .filter((line) => !/^\s*[-|]+\s*$/.test(line))
    .join('\n')
    .trim();
}

function RichText({ text }) {
  const cleaned = formatText(text);
  const lines = cleaned.split('\n');

  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        const parts = line.split(/(\*\*.*?\*\*)/g);
        return (
          <p key={index} className="whitespace-pre-wrap break-words">
            {parts.map((part, partIndex) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
              }
              return <span key={partIndex}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function AIChatWidget() {
  const router = useRouter();
  const { addToCart, itemCount, total } = useStore();
  const { t, formatNumber } = useLanguage();

  const quickPrompts = [
    t('chatPrompt1'),
    t('chatPrompt2'),
    t('chatPrompt3'),
    t('chatPrompt4'),
  ];

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([welcome]);
  const [loading, setLoading] = useState(false);
  const [showOrder, setShowOrder] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [orderResult, setOrderResult] = useState('');
  const [addedIds, setAddedIds] = useState([]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, orderResult]);

  async function sendMessage(text = message) {
    const content = text.trim();
    if (!content || loading) return;

    const previousMessages = messages.filter(
      (item) => item.role === 'user' || item.role === 'assistant'
    );
    const next = [...messages, { role: 'user', content, products: [] }];

    setMessages(next);
    setMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          history: previousMessages.slice(-8).map((item) => ({
            role: item.role,
            content: item.isWelcome ? t('chatWelcome') : item.content,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t('aiRequestFailed'));
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || t('aiNoReply'),
          products: Array.isArray(data.products) ? data.products : [],
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: error.message || t('connectionFailed'),
          products: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleAddToCart(product) {
    if (!product?._id || typeof product.price !== 'number') return;
    addToCart(product);
    setAddedIds((prev) => [...prev, product._id]);
  }

  function voiceInput() {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: t('voiceUnsupported'),
          products: [],
        },
      ]);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'bn-BD';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) =>
      setMessage(event.results[0][0].transcript);
    recognition.onerror = () => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: t('voiceFailed'),
          products: [],
        },
      ]);
    };
    recognition.start();
  }

  async function trackOrder(event) {
    event.preventDefault();
    setOrderResult(t('checking'));

    try {
      const response = await fetch('/api/ai-chat/order-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, phone }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('orderNotFound'));

      const statusLabels = {
        pending: t('statusPending'),
        confirmed: t('statusConfirmed'),
        cancelled: t('statusCancelled'),
        completed: t('statusCompleted'),
      };

      setOrderResult(
        `${t('orderLabel')}: ${data.order.orderId}\n${t('statusLabel')}: ${
          statusLabels[data.order.status] || data.order.status
        }\n${t('total')}: ৳${formatNumber(data.order.total)}`
      );
    } catch (error) {
      setOrderResult(error.message || t('statusCheckFailed'));
    }
  }

  const shellClass = expanded
    ? 'inset-2 rounded-2xl sm:inset-5'
    : 'inset-x-2 bottom-2 top-16 rounded-3xl sm:inset-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[650px] sm:w-[430px]';

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={t('openAI')}
        className="fixed bottom-5 right-5 z-[100] flex h-16 w-16 items-center justify-center rounded-full bg-orange-500 text-white shadow-xl transition hover:scale-105 hover:bg-orange-600"
      >
        <Bot size={28} />
        <span className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
      </button>
    );
  }

  return (
    <section
      aria-label={t('aiAssistantLabel')}
      className={`fixed z-[100] flex flex-col overflow-hidden border border-orange-100 bg-white shadow-2xl ${shellClass}`}
    >
      <header className="flex shrink-0 items-center gap-2 bg-gradient-to-r from-orange-500 to-orange-400 px-3 py-3 text-white sm:gap-3 sm:px-4">
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20">
          <Bot size={24} />
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-orange-500 bg-emerald-400" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold">Orderly AI</h2>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
              {t('aiBadge')}
            </span>
          </div>
          <p className="text-xs text-white/90">{t('aiSubtitle')}</p>
        </div>

        <button
          onClick={() => {
            setMessages([welcome]);
            setOrderResult('');
            setAddedIds([]);
          }}
          aria-label={t('clearChat')}
          className="rounded-lg p-1.5 hover:bg-white/20"
        >
          <Trash2 size={17} />
        </button>

        <button
          onClick={() => setExpanded(!expanded)}
          aria-label={t('expandMinimize')}
          className="hidden rounded-lg p-1.5 hover:bg-white/20 sm:block"
        >
          {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>

        <button
          onClick={() => setOpen(false)}
          aria-label={t('closeChat')}
          className="rounded-lg p-1.5 hover:bg-white/20"
        >
          <X size={21} />
        </button>
      </header>

      <div className="flex shrink-0 items-center gap-2 border-b border-orange-100 bg-orange-50/60 px-4 py-2.5 text-xs text-slate-600">
        <span className="flex-1">{t('onlineSupport')}</span>
        <button
          onClick={() => setShowOrder(!showOrder)}
          className="font-semibold text-orange-600 hover:underline"
        >
          <PackageSearch className="mr-1 inline" size={14} />
          {t('orderStatus')}
        </button>
      </div>

      {showOrder && (
        <form onSubmit={trackOrder} className="shrink-0 space-y-2 border-b bg-white p-3">
          <p className="text-sm font-semibold text-slate-800">
            {t('trackOrderTitle')}
          </p>
          <input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder={t('orderIdPlaceholder')}
            required
            maxLength={100}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-orange-400"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t('orderPhonePlaceholder')}
            required
            maxLength={30}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-orange-400"
          />
          <button type="submit" className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white">
            {t('checkStatus')}
          </button>
          {orderResult && (
            <p aria-live="polite" className="whitespace-pre-line break-words text-sm text-slate-700">
              {orderResult}
            </p>
          )}
        </form>
      )}

      <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto bg-[#fffdfa] p-3 sm:p-4">
        {messages.map((item, index) => (
          <div key={`${index}-${item.role}`} className={`flex gap-2 ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {item.role === 'assistant' && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                <Bot size={17} />
              </div>
            )}

            <div className={`min-w-0 max-w-[88%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${
              item.role === 'user'
                ? 'rounded-br-sm bg-orange-500 text-white'
                : 'rounded-bl-sm border border-slate-100 bg-white text-slate-800 shadow-sm'
            }`}>
              <RichText text={item.isWelcome ? t('chatWelcome') : item.content} />

              {item.role === 'assistant' && item.products?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {item.products.map((product) => {
                    const alreadyAdded = addedIds.includes(product._id);

                    return (
                      <div key={product._id} className="rounded-xl border border-orange-100 bg-white p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold leading-5 text-slate-900">
                              {product.name}
                            </p>
                            {product.category && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {product.category}
                              </p>
                            )}
                            {product.description && (
                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {product.description}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-right font-bold text-orange-600">
                            ৳{formatNumber(getFinalPrice(product))}
                            {hasDiscount(product) && (
                              <span className="block text-[11px] font-medium text-slate-400 line-through">
                                ৳{formatNumber(product.price)}
                              </span>
                            )}
                          </span>
                        </div>

                        <button
                          onClick={() => handleAddToCart(product)}
                          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
                        >
                          {alreadyAdded ? <Check size={15} /> : <Plus size={15} />}
                          {alreadyAdded ? t('addOneMore') : t('addToCart')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <p className="text-sm text-slate-500">
            {t('typing')}
          </p>
        )}
        <div ref={endRef} />
      </div>

      <div className="flex shrink-0 gap-2 overflow-x-auto border-t bg-white px-3 py-2.5">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            onClick={() => sendMessage(prompt)}
            disabled={loading}
            className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-orange-300 hover:bg-orange-50 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="shrink-0 border-t bg-white px-3 pt-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            onClick={() => router.push('/cart')}
            className="flex min-w-0 items-center gap-2 rounded-xl border border-orange-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-orange-50"
          >
            <ShoppingCart size={16} className="shrink-0 text-orange-500" />
            <span>
              {t('viewCart')} ({formatNumber(itemCount)})
            </span>
            <span className="text-orange-600">৳{formatNumber(total)}</span>
          </button>
          <button
            onClick={() => router.push('/checkout')}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-orange-500 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-600"
          >
            {t('checkout')} <ArrowRight size={15} />
          </button>
        </div>

        <form onSubmit={(event) => { event.preventDefault(); sendMessage(); }} className="pb-2">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-orange-300">
            <button
              type="button"
              onClick={voiceInput}
              aria-label={t('voiceInput')}
              className="rounded-xl p-2 text-slate-500 hover:bg-orange-50 hover:text-orange-600"
            >
              <Mic size={19} />
            </button>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t('messagePlaceholder')}
              maxLength={1000}
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!message.trim() || loading}
              aria-label={t('sendMessage')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-400 text-white hover:bg-orange-500 disabled:opacity-50"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 px-1 pb-1 text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck size={12} className="text-emerald-500" />
              {t('aiPowered')}
            </span>
            <span>{t('languageNote')}</span>
          </div>
        </form>
      </div>
    </section>
  );
}