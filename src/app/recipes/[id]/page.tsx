import { buildInitialRecipesSeed } from '@/data/seed-recipes';
import RecipeDetailClient from './RecipeDetailClient';

export function generateStaticParams() {
  const { recipes } = buildInitialRecipesSeed();
  return recipes.map((recipe) => ({ id: recipe.id }));
}

export default function RecipeDetailPage() {
  return <RecipeDetailClient />;
}
