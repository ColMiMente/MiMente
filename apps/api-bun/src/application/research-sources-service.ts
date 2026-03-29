interface ResearchSource {
  id: string;
  title: string;
  sourceName: string;
  sourceType: 'paper' | 'historical' | 'reference';
  url: string;
  snippet: string;
  publishedAt?: string;
  authors?: string[];
  score: number;
}

interface ResearchContext {
  topic: string;
  sources: ResearchSource[];
  compiledText: string;
}

function sanitizeText(value: string | undefined | null): string {
  return (value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreSourceType(type: ResearchSource['sourceType']): number {
  if (type === 'paper') return 300;
  if (type === 'historical') return 200;
  return 100;
}

class ResearchSourcesService {
  private readonly requestTimeoutMs = 12000;

  private async fetchJson<T>(url: string): Promise<T | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'MiMenteOnline/1.0 (+research-summaries)',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      return await response.json() as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async fetchCrossref(topic: string, limit: number): Promise<ResearchSource[]> {
    const query = encodeURIComponent(topic);
    const url = `https://api.crossref.org/works?query=${query}&rows=${Math.min(limit, 10)}&sort=relevance`;
    const payload = await this.fetchJson<any>(url);

    const items = Array.isArray(payload?.message?.items) ? payload.message.items : [];
    return items
      .map((item: any, index: number) => {
        const title = sanitizeText(Array.isArray(item?.title) ? item.title[0] : item?.title);
        if (!title) return null;

        const abstract = sanitizeText(item?.abstract);
        const journal = sanitizeText(Array.isArray(item?.['container-title']) ? item['container-title'][0] : '');
        const authors = Array.isArray(item?.author)
          ? item.author
              .map((author: any) => `${author?.given || ''} ${author?.family || ''}`.trim())
              .filter((name: string) => name.length > 0)
              .slice(0, 4)
          : [];

        const publishedYear = item?.issued?.['date-parts']?.[0]?.[0];
        const snippet = sanitizeText(abstract || `${title}. ${journal}` || 'Scientific reference found in Crossref.');
        const doi = sanitizeText(item?.DOI);
        const sourceUrl = item?.URL || (doi ? `https://doi.org/${doi}` : 'https://api.crossref.org');

        return {
          id: `crossref-${index + 1}`,
          title,
          sourceName: journal || 'Crossref',
          sourceType: 'paper' as const,
          url: sourceUrl,
          snippet,
          publishedAt: publishedYear ? String(publishedYear) : undefined,
          authors,
          score: scoreSourceType('paper') + Number(item?.is_referenced_by_count || 0),
        } satisfies ResearchSource;
      })
      .filter((entry: ResearchSource | null): entry is ResearchSource => Boolean(entry));
  }

  private async fetchOpenAlex(topic: string, limit: number): Promise<ResearchSource[]> {
    const query = encodeURIComponent(topic);
    const url = `https://api.openalex.org/works?search=${query}&per-page=${Math.min(limit, 12)}&filter=type:article|preprint|book-chapter`;
    const payload = await this.fetchJson<any>(url);

    const items = Array.isArray(payload?.results) ? payload.results : [];
    return items
      .map((item: any, index: number) => {
        const title = sanitizeText(item?.display_name);
        if (!title) return null;

        const abstract = sanitizeText(item?.abstract_inverted_index ? Object.keys(item.abstract_inverted_index).join(' ') : '');
        const venue = sanitizeText(item?.primary_location?.source?.display_name);
        const citedBy = Number(item?.cited_by_count || 0);
        const year = item?.publication_year ? String(item.publication_year) : undefined;
        const authors = Array.isArray(item?.authorships)
          ? item.authorships
              .map((authorship: any) => sanitizeText(authorship?.author?.display_name))
              .filter((name: string) => name.length > 0)
              .slice(0, 4)
          : [];

        const sourceUrl = item?.primary_location?.landing_page_url
          || item?.doi
          || item?.id
          || 'https://api.openalex.org';

        return {
          id: `openalex-${index + 1}`,
          title,
          sourceName: venue || 'OpenAlex',
          sourceType: 'paper' as const,
          url: sourceUrl,
          snippet: sanitizeText(abstract || `${title}. ${venue}` || 'Scientific source found in OpenAlex.'),
          publishedAt: year,
          authors,
          score: scoreSourceType('paper') + citedBy,
        } satisfies ResearchSource;
      })
      .filter((entry: ResearchSource | null): entry is ResearchSource => Boolean(entry));
  }

  private async fetchWikipedia(topic: string, limit: number): Promise<ResearchSource[]> {
    const query = encodeURIComponent(topic);
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&utf8=1&origin=*&srlimit=${Math.min(limit, 8)}&srsearch=${query}`;
    const searchPayload = await this.fetchJson<any>(searchUrl);

    const items = Array.isArray(searchPayload?.query?.search) ? searchPayload.query.search : [];

    return items
      .map((item: any, index: number) => {
        const title = sanitizeText(item?.title);
        if (!title) return null;

        const snippet = sanitizeText(item?.snippet || 'Historical/general reference from Wikipedia.');
        const pageId = item?.pageid;
        const sourceUrl = pageId
          ? `https://en.wikipedia.org/?curid=${pageId}`
          : `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;

        return {
          id: `wikipedia-${index + 1}`,
          title,
          sourceName: 'Wikipedia',
          sourceType: 'historical' as const,
          url: sourceUrl,
          snippet,
          score: scoreSourceType('historical') + Math.max(0, 80 - index * 5),
        } satisfies ResearchSource;
      })
      .filter((entry: ResearchSource | null): entry is ResearchSource => Boolean(entry));
  }

  private dedupeSources(sources: ResearchSource[]): ResearchSource[] {
    const seen = new Set<string>();
    const deduped: ResearchSource[] = [];

    for (const source of sources) {
      const key = `${source.title.toLowerCase()}::${source.sourceName.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(source);
    }

    return deduped;
  }

  private buildCompiledText(topic: string, rankedSources: ResearchSource[]): string {
    const sections = rankedSources.map((source, index) => {
      const marker = `S${index + 1}`;
      const meta = [
        `Title: ${source.title}`,
        `Type: ${source.sourceType}`,
        `Source: ${source.sourceName}`,
        source.publishedAt ? `Year: ${source.publishedAt}` : '',
        source.authors && source.authors.length > 0 ? `Authors: ${source.authors.join(', ')}` : '',
        `URL: ${source.url}`,
      ].filter(Boolean);

      return `[${marker}]\n${meta.join('\n')}\nSummary: ${source.snippet}`;
    });

    const header = `Research Topic: ${topic}\n\nCurated Sources (prioritized scholarly/historical):`;
    return `${header}\n\n${sections.join('\n\n')}`.slice(0, 22000);
  }

  async collect(topic: string): Promise<ResearchContext> {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      return {
        topic: cleanTopic,
        sources: [],
        compiledText: '',
      };
    }

    const [crossref, openAlex, wikipedia] = await Promise.all([
      this.fetchCrossref(cleanTopic, 8),
      this.fetchOpenAlex(cleanTopic, 8),
      this.fetchWikipedia(cleanTopic, 5),
    ]);

    const merged = this.dedupeSources([...crossref, ...openAlex, ...wikipedia]);

    const ranked: ResearchSource[] = merged
      .sort((a, b) => b.score - a.score)
      .slice(0, 14);

    return {
      topic: cleanTopic,
      sources: ranked,
      compiledText: this.buildCompiledText(cleanTopic, ranked),
    };
  }
}

export type { ResearchContext, ResearchSource };
export const researchSourcesService = new ResearchSourcesService();
