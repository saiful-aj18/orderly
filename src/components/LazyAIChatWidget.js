'use client';

/**
 * Loads the AI chat widget (and the icon pack it uses) AFTER the page is
 * interactive, so it no longer blocks the first load.
 */
import dynamic from 'next/dynamic';

const AIChatWidget = dynamic(() => import('@/components/AIChatWidget'), {
  ssr: false,
});

export default function LazyAIChatWidget() {
  return <AIChatWidget />;
}