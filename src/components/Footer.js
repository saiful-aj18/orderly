export default function Footer() {
  return <footer className="mt-20 border-t border-stone-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 text-sm text-stone-500 sm:flex-row sm:items-center sm:justify-between md:px-8"><p>© {new Date().getFullYear()} {process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen'}.</p><p>Freshly made. Easily ordered.</p></div></footer>;
}
