export interface PaginationMeta {
  total: number;
  totalPages: number;
  currentPage: number;
  limit: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: PaginationMeta;
}
