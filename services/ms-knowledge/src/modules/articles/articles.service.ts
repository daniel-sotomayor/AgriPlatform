import { Injectable, NotFoundException } from '@nestjs/common';
import { ARTICLES, Article } from '../../seed/articles.seed';

@Injectable()
export class ArticlesService {
  getAll(category?: string, q?: string): Article[] {
    let items = [...ARTICLES];
    if (category) {
      const cat = category.toLowerCase();
      items = items.filter((a) => a.category.toLowerCase() === cat);
    }
    if (q) {
      const term = q.toLowerCase();
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(term) ||
          a.excerpt.toLowerCase().includes(term) ||
          a.content.toLowerCase().includes(term),
      );
    }
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }

  getById(id: number): Article {
    const article = ARTICLES.find((a) => a.id === id);
    if (!article) {
      throw new NotFoundException(`Artículo ${id} no encontrado`);
    }
    return article;
  }

  getCategories(): { name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const a of ARTICLES) {
      counts.set(a.category, (counts.get(a.category) || 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }
}
