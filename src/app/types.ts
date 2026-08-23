export interface Post {
  slug: string;
  no: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  minutes: number;
  sector: string;
  sectorEn: string;
  html?: string;
  year?: number;
}

export type Route =
  | { view: 'home' }
  | { view: 'post'; slug: string }
  | { view: 'archives' }
  | { view: 'tags' }
  | { view: 'about' };
