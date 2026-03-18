const buildPaginationQuery = (
  baseQuery,
  { page = 1, limit = 20, sort_by, sort_order = 'asc', allowedSortFields = [] },
) => {
  const offset = (page - 1) * limit;
  let orderClause = '';

  if (sort_by && allowedSortFields.includes(sort_by)) {
    const direction = sort_order === 'desc' ? 'DESC' : 'ASC';
    orderClause = ` ORDER BY ${sort_by} ${direction}`;
  }

  return {
    query: `${baseQuery}${orderClause} LIMIT $LIMIT OFFSET $OFFSET`,
    limit,
    offset,
    page,
  };
};

const formatPaginationResponse = (rows, totalCount, page, limit) => {
  const totalPages = Math.ceil(totalCount / limit);
  return {
    data: rows,
    pagination: {
      total: totalCount,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
};

module.exports = { buildPaginationQuery, formatPaginationResponse };
