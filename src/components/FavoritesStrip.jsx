import { Heart } from 'lucide-react';
import { photo, PHOTO } from '../photo';

// "Любими": the recipes this account saved (from the app or from the site), newest first.
export default function FavoritesStrip({ recipes, onOpen, messages }) {
  if (!recipes.length) return null;
  return (
    <section className="mb-6" aria-label={messages.favorites}>
      <h2 className="mb-3 flex items-center gap-2 font-serif text-xl font-semibold text-stone-900">
        <Heart size={18} strokeWidth={1.75} className="text-orange-600" fill="currentColor" />
        {messages.favorites} <span className="text-sm font-normal text-stone-500">· {recipes.length}</span>
      </h2>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {recipes.map((recipe) => (
          <button key={recipe.id} type="button" onClick={() => onOpen(recipe)} className="w-36 flex-none overflow-hidden bg-white text-left shadow-sm hover:shadow-md">
            <div className="aspect-[4/3] bg-stone-100">
              {recipe.image && <img src={photo(recipe.image, PHOTO.card)} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </div>
            <span className="block px-2 py-2 text-xs leading-snug text-stone-800">{recipe.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
