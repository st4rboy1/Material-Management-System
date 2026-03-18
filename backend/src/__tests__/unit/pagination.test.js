const { buildPaginationQuery, formatPaginationResponse } = require('../../utils/pagination');

describe('buildPaginationQuery', () => {
  const baseQuery = 'SELECT * FROM materials';

  it('builds query with default page and limit', () => {
    const result = buildPaginationQuery(baseQuery, {});
    expect(result.query).toBe('SELECT * FROM materials LIMIT $LIMIT OFFSET $OFFSET');
    expect(result.limit).toBe(20);
    expect(result.offset).toBe(0);
    expect(result.page).toBe(1);
  });

  it('calculates correct offset for page 3 with limit 10', () => {
    const result = buildPaginationQuery(baseQuery, { page: 3, limit: 10 });
    expect(result.offset).toBe(20);
    expect(result.limit).toBe(10);
    expect(result.page).toBe(3);
  });

  it('adds ORDER BY clause when sort_by is in allowedSortFields', () => {
    const result = buildPaginationQuery(baseQuery, {
      sort_by: 'name',
      sort_order: 'asc',
      allowedSortFields: ['name', 'created_at'],
    });
    expect(result.query).toBe(
      'SELECT * FROM materials ORDER BY name ASC LIMIT $LIMIT OFFSET $OFFSET',
    );
  });

  it('applies DESC direction when sort_order is desc', () => {
    const result = buildPaginationQuery(baseQuery, {
      sort_by: 'created_at',
      sort_order: 'desc',
      allowedSortFields: ['name', 'created_at'],
    });
    expect(result.query).toContain('ORDER BY created_at DESC');
  });

  it('defaults sort direction to ASC when sort_order is not desc', () => {
    const result = buildPaginationQuery(baseQuery, {
      sort_by: 'name',
      sort_order: 'invalid',
      allowedSortFields: ['name'],
    });
    expect(result.query).toContain('ORDER BY name ASC');
  });

  it('ignores sort_by when not in allowedSortFields', () => {
    const result = buildPaginationQuery(baseQuery, {
      sort_by: 'password_hash',
      allowedSortFields: ['name', 'created_at'],
    });
    expect(result.query).not.toContain('ORDER BY');
  });

  it('ignores sort_by when allowedSortFields is empty', () => {
    const result = buildPaginationQuery(baseQuery, {
      sort_by: 'name',
      allowedSortFields: [],
    });
    expect(result.query).not.toContain('ORDER BY');
  });

  it('ignores sort_by when not provided', () => {
    const result = buildPaginationQuery(baseQuery, {
      allowedSortFields: ['name'],
    });
    expect(result.query).not.toContain('ORDER BY');
  });
});

describe('formatPaginationResponse', () => {
  it('formats response with correct pagination metadata', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const result = formatPaginationResponse(rows, 50, 1, 10);

    expect(result.data).toBe(rows);
    expect(result.pagination).toEqual({
      total: 50,
      page: 1,
      limit: 10,
      totalPages: 5,
      hasNext: true,
      hasPrev: false,
    });
  });

  it('sets hasNext to false on last page', () => {
    const result = formatPaginationResponse([], 20, 2, 10);
    expect(result.pagination.hasNext).toBe(false);
    expect(result.pagination.hasPrev).toBe(true);
  });

  it('sets hasPrev to false on first page', () => {
    const result = formatPaginationResponse([], 10, 1, 10);
    expect(result.pagination.hasPrev).toBe(false);
  });

  it('calculates totalPages correctly with partial last page', () => {
    const result = formatPaginationResponse([], 21, 1, 10);
    expect(result.pagination.totalPages).toBe(3);
  });

  it('returns totalPages 0 when totalCount is 0', () => {
    const result = formatPaginationResponse([], 0, 1, 10);
    expect(result.pagination.totalPages).toBe(0);
    expect(result.pagination.hasNext).toBe(false);
    expect(result.pagination.hasPrev).toBe(false);
  });

  it('handles single page of results', () => {
    const result = formatPaginationResponse([{ id: 1 }], 1, 1, 10);
    expect(result.pagination.totalPages).toBe(1);
    expect(result.pagination.hasNext).toBe(false);
    expect(result.pagination.hasPrev).toBe(false);
  });

  it('correctly identifies middle page', () => {
    const result = formatPaginationResponse([], 30, 2, 10);
    expect(result.pagination.hasNext).toBe(true);
    expect(result.pagination.hasPrev).toBe(true);
  });
});
