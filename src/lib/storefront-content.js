/**
 * File: src/lib/storefront-content.js   (NEW)
 *
 * All the editable text for the new storefront sections lives here:
 *   - FAQ, Team, Delivery area, Footer labels
 * Every text has { en, bn }. Change the words here, no need to touch the components.
 *
 * Contact details (phone, bKash, Facebook, YouTube, address) come from .env.local,
 * see the NEXT_PUBLIC_* names at the bottom of this file.
 */

/* ------------------------------------------------------------------ */
/* Delivery area (used in FAQ, footer and checkout)                    */
/* ------------------------------------------------------------------ */
export const deliveryArea = {
  title: { en: 'Delivery area', bn: 'ডেলিভারি এরিয়া' },
  northSouth: {
    en: 'North–South: Sheaikhpara to WAPDA Gate',
    bn: 'উত্তর-দক্ষিণ: শেখপাড়া থেকে ওয়াপদা গেট',
  },
  eastWest: {
    en: 'East–West: Nichtaluk to Alam Shafi School',
    bn: 'পূর্ব-পশ্চিম: নিচতালুক থেকে আলম শফি স্কুল',
  },
  insideFee: {
    en: 'Inside the area: delivery charge only ৳20',
    bn: 'এলাকার ভেতরে ডেলিভারি চার্জ: মাত্র ৳২০',
  },
  outside: {
    en: 'Outside the area: possible on orders of ৳300 or more. The charge depends on your location.',
    bn: 'এলাকার বাইরে: ন্যূনতম ৩০০ টাকার অর্ডারে ব্যবস্থা করা যাবে। চার্জ লোকেশন অনুযায়ী নির্ধারিত হবে।',
  },
  highRise: {
    en: 'Note: for high-rise buildings, please come down to the ground floor to receive your food.',
    bn: 'বিশেষ দ্রষ্টব্য: বহুতল ভবনের ক্ষেত্রে অনুগ্রহ করে নিচ তলায় এসে খাবারটি রিসিভ করতে হবে।',
  },
};

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */
export const faqContent = {
  eyebrow: { en: 'FAQ', bn: 'প্রশ্নোত্তর' },
  title: { en: 'Frequently asked questions', bn: 'সচরাচর জিজ্ঞাসা' },
  subtitle: {
    en: 'Quick answers about delivery, payment and ordering.',
    bn: 'ডেলিভারি, পেমেন্ট আর অর্ডার নিয়ে দ্রুত উত্তর।',
  },
  stillAsking: {
    en: 'Still have a question? Message us on WhatsApp.',
    bn: 'আরও কিছু জানার আছে? WhatsApp-এ মেসেজ করুন।',
  },
  items: [
    {
      q: { en: 'Which areas do you deliver to?', bn: 'কোন কোন এলাকায় ডেলিভারি দেন?' },
      a: {
        en: 'We currently deliver from Shekhpara to WAPDA Gate (north–south) and from Nichtaluk to Alam Shafi School (east–west). If you are outside this area, let us know. We can arrange it on orders of ৳300 or more.',
        bn: 'বর্তমানে উত্তর-দক্ষিণে শেখপাড়া থেকে ওয়াপদা গেট এবং পূর্ব-পশ্চিমে নিচতালুক থেকে আলম শফি স্কুল পর্যন্ত ডেলিভারি দিই। এলাকার বাইরে হলে জানান, ন্যূনতম ৩০০ টাকার অর্ডারে ব্যবস্থা করা যাবে।',
      },
    },
    {
      q: { en: 'What is the delivery charge?', bn: 'ডেলিভারি চার্জ কত?' },
      a: {
        en: 'Inside the delivery area the charge is only ৳20. Outside the area it depends on your location (minimum order ৳300).',
        bn: 'ডেলিভারি এলাকার ভেতরে চার্জ মাত্র ২০ টাকা। এলাকার বাইরে চার্জ লোকেশন অনুযায়ী হবে (ন্যূনতম ৩০০ টাকার অর্ডার)।',
      },
    },
    {
      q: { en: 'How do I place an order?', bn: 'কীভাবে অর্ডার করব?' },
      a: {
        en: 'Add your favourite items from the menu, go to checkout, enter your name, phone and location, then send the order. You can also message us directly on WhatsApp.',
        bn: 'মেনু থেকে পছন্দের খাবার যোগ করুন, চেকআউটে গিয়ে নাম, ফোন ও লোকেশন দিয়ে অর্ডার পাঠান। চাইলে সরাসরি WhatsApp-এও অর্ডার করতে পারেন।',
      },
    },
    {
      q: { en: 'How long does delivery take?', bn: 'ডেলিভারি পেতে কত সময় লাগে?' },
      a: {
        en: 'Usually shortly after we confirm your order. It can take a little longer when you are far away or at busy times.',
        bn: 'সাধারণত অর্ডার কনফার্মের পর অল্প সময়ের মধ্যেই পৌঁছে দিই। দূরত্ব ও ভিড়ের সময়ে কিছুটা বেশি লাগতে পারে।',
      },
    },
    {
      q: { en: 'How do I pay?', bn: 'পেমেন্ট কীভাবে করব?' },
      a: {
        en: 'Cash on delivery. If you want to pay by bKash or Nagad, tell us on WhatsApp.',
        bn: 'ক্যাশ অন ডেলিভারি। বিকাশ/নগদে পেমেন্ট করতে চাইলে WhatsApp-এ জানান।',
      },
    },
    {
      q: { en: 'How can I get my food faster?', bn: 'দ্রুত ডেলিভারি পেতে কী করব?' },
      a: {
        en: 'Tap “Add my current location” at checkout, or give the name of a well-known place nearby, and keep your phone switched on.',
        bn: 'চেকআউটে “আমার বর্তমান লোকেশন যোগ করুন” চাপুন বা কাছের একটি পরিচিত জায়গার নাম দিন, আর ফোনটি খোলা রাখুন।',
      },
    },
    {
      q: { en: 'Can I cancel or change my order?', bn: 'অর্ডার বাতিল বা পরিবর্তন করা যাবে?' },
      a: {
        en: 'Yes, if you tell us on WhatsApp before we start cooking.',
        bn: 'রান্না শুরুর আগে WhatsApp-এ জানালে পরিবর্তন বা বাতিল করা যাবে।',
      },
    },
    {
      q: {
        en: 'Do you deliver up to the upper floors of tall buildings?',
        bn: 'বহুতল ভবনে খাবার উপরে পৌঁছে দেবেন?',
      },
      a: {
        en: 'Sorry, for high-rise buildings please come down to the ground floor to receive your food. This lets us deliver quickly to everyone.',
        bn: 'দুঃখিত, বহুতল ভবনের ক্ষেত্রে অনুগ্রহ করে নিচ তলায় এসে খাবারটি রিসিভ করতে হবে। এতে সবার কাছে দ্রুত ডেলিভারি পৌঁছানো সম্ভব হয়।',
      },
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Team                                                                */
/* ------------------------------------------------------------------ */
// `image`: leave '' to show a coloured initial/emoji avatar, or put a photo in
// /public/team/ and write the path, e.g. image: '/team/shihab.jpg'
export const teamContent = {
  eyebrow: { en: 'The people behind your food', bn: 'যাদের হাতে আপনার খাবার' },
  title: { en: 'Our team', bn: 'আমাদের টিম' },
  members: [
    {
      name: { en: 'Saiful Islam', bn: 'সাইফুল ইসলাম' },
      role: { en: 'Director', bn: 'পরিচালক' },
      emoji: '👨‍💼',
      image: 'https://avatars.githubusercontent.com/u/216739877?v=4?auto=format&fit=crop&w=300&q=80',
    },
    {
      name: { en: 'Mohammad Hossain', bn: 'মোহাম্মদ হোসেন' },
      role: { en: 'Manager', bn: 'ম্যানেজার' },
      emoji: '🧑‍💼',
      image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    },
    {
      name: { en: 'MD Ripon Khan', bn: 'রিপন খান' },
      role: { en: 'Supervisor', bn: 'সুপারভাইজার' },
      emoji: '📋',
      image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80',
    },
    {
      name: { en: 'Mohammad Saif', bn: 'মোহাম্মদ সাইফ ' },
      role: { en: 'Chef', bn: 'শেফ' },
      emoji: '👨‍🍳',
      image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */
export const footerContent = {
  tagline: {
    en: 'Fresh food, home delivery.',
    bn: 'তাজা খাবার, হোম ডেলিভারি।',
  },
  quickLinks: { en: 'Quick links', bn: 'দ্রুত লিঙ্ক' },
  contact: { en: 'Contact', bn: 'যোগাযোগ' },
  follow: { en: 'Follow us', bn: 'আমাদের ফলো করুন' },
  links: [
    { href: '/#menu', label: { en: 'Menu', bn: 'মেনু' } },
    { href: '/#story', label: { en: 'About us', bn: 'আমাদের সম্পর্কে' } },
    { href: '/#team', label: { en: 'Our team', bn: 'আমাদের টিম' } },
    { href: '/#visit', label: { en: 'Find us', bn: 'আমাদের খুঁজুন' } },
    { href: '/#faq', label: { en: 'FAQ', bn: 'সচরাচর জিজ্ঞাসা' } },
    { href: '/cart', label: { en: 'Cart', bn: 'কার্ট' } },
    { href: '/account', label: { en: 'My account', bn: 'আমার অ্যাকাউন্ট' } },
  ],
  call: { en: 'Call', bn: 'কল' },
  whatsapp: { en: 'WhatsApp', bn: 'WhatsApp' },
  bkash: { en: 'bKash (payment)', bn: 'বিকাশ (পেমেন্ট)' },
  rights: { en: 'All rights reserved.', bn: 'সর্বস্বত্ব সংরক্ষিত।' },
};

/* ------------------------------------------------------------------ */
/* Checkout location button text                                       */
/* ------------------------------------------------------------------ */
export const locationText = {
  button: { en: 'Add my current location', bn: 'আমার বর্তমান লোকেশন যোগ করুন' },
  loading: { en: 'Getting your location…', bn: 'লোকেশন নেওয়া হচ্ছে…' },
  added: { en: 'Location added', bn: 'লোকেশন যোগ হয়েছে' },
  viewMap: { en: 'View on map', bn: 'ম্যাপে দেখুন' },
  remove: { en: 'Remove', bn: 'সরান' },
  hint: {
    en: 'Helps the rider find you faster. Your location is only sent with this order.',
    bn: 'রাইডার দ্রুত আপনাকে খুঁজে পাবে। লোকেশন শুধু এই অর্ডারের সাথে পাঠানো হবে।',
  },
  unsupported: {
    en: 'Your browser does not support location. Please type your address.',
    bn: 'আপনার ব্রাউজারে লোকেশন সাপোর্ট নেই। ঠিকানা লিখে দিন।',
  },
  denied: {
    en: 'Location permission was blocked. Allow it in your browser settings, or type your address.',
    bn: 'লোকেশনের অনুমতি বন্ধ আছে। ব্রাউজার সেটিংসে অনুমতি দিন অথবা ঠিকানা লিখুন।',
  },
  unavailable: {
    en: 'Could not find your location. Please try again or type your address.',
    bn: 'লোকেশন পাওয়া যায়নি। আবার চেষ্টা করুন বা ঠিকানা লিখুন।',
  },
  timeout: {
    en: 'Getting your location took too long. Please try again.',
    bn: 'লোকেশন পেতে বেশি সময় লাগছে। আবার চেষ্টা করুন।',
  },
  messageLabel: { en: 'Map location', bn: 'ম্যাপ লোকেশন' },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
// pick(text, language) -> { en, bn } -> the right string
export function pick(text, language) {
  if (!text) return '';
  return (language === 'bn' ? text.bn : text.en) || text.en || text.bn || '';
}

// 8801861661122 -> 01861-661122 (for display)
export function formatLocalPhone(digits) {
  const clean = String(digits || '').replace(/\D/g, '');
  if (!clean) return '';
  const local = clean.startsWith('880') ? `0${clean.slice(3)}` : clean;
  return local.length === 11 ? `${local.slice(0, 5)}-${local.slice(5)}` : local;
}

/*
 * .env.local values used by the footer (all optional):
 *   NEXT_PUBLIC_WHATSAPP_NUMBER=8801861661122
 *   NEXT_PUBLIC_BKASH_NUMBER=01870996968
 *   NEXT_PUBLIC_FACEBOOK_URL=https://www.facebook.com/yourpage
 *   NEXT_PUBLIC_YOUTUBE_URL=https://www.youtube.com/@yourchannel
 *   NEXT_PUBLIC_STORE_ADDRESS="Sitakunda, Chattogram"
 *   NEXT_PUBLIC_STORE_ADDRESS_BN="সীতাকুণ্ড, চট্টগ্রাম"
 */
