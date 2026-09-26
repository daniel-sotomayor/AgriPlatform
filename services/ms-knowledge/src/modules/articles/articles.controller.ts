import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ArticlesService } from './articles.service';

@ApiTags('knowledge')
@Controller('api/v1/knowledge')
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Get('articles')
  @ApiOperation({ summary: 'Listar artículos de la base de conocimiento' })
  @ApiQuery({ name: 'category', required: false, description: 'Filtrar por categoría' })
  @ApiQuery({ name: 'q', required: false, description: 'Buscar en título, resumen o contenido' })
  getArticles(
    @Query('category') category?: string,
    @Query('q') q?: string,
  ) {
    const data = this.articlesService.getAll(category, q);
    return { data, total: data.length };
  }

  @Get('articles/:id')
  @ApiOperation({ summary: 'Obtener un artículo por id' })
  getArticle(@Param('id', ParseIntPipe) id: number) {
    return this.articlesService.getById(id);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Listar categorías con número de artículos' })
  getCategories() {
    return this.articlesService.getCategories();
  }
}
