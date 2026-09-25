import React from 'react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  pageSize = 10,
}) => {
  const canPrevious = currentPage > 1;
  const canNext = currentPage < totalPages;

  const handlePrevious = () => {
    if (canPrevious) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNext = () => {
    if (canNext) {
      onPageChange(currentPage + 1);
    }
  };

  const pageNumbers = [];
  const maxVisible = 5;
  const startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  const endPage = Math.min(totalPages, startPage + maxVisible - 1);

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  return (
    <nav data-testid="pagination" className="pagination" aria-label="Pagination">
      <button
        data-testid="prev-btn"
        onClick={handlePrevious}
        disabled={!canPrevious}
        className="btn btn-pagination"
        aria-label="Previous page"
      >
        Previous
      </button>

      <div className="page-numbers">
        {startPage > 1 && (
          <>
            <button
              data-testid="page-1"
              onClick={() => onPageChange(1)}
              className={currentPage === 1 ? 'active' : ''}
            >
              1
            </button>
            {startPage > 2 && <span className="ellipsis">...</span>}
          </>
        )}

        {pageNumbers.map((page) => (
          <button
            key={page}
            data-testid={`page-${page}`}
            onClick={() => onPageChange(page)}
            className={`page-number ${currentPage === page ? 'active' : ''}`}
            aria-current={currentPage === page ? 'page' : undefined}
          >
            {page}
          </button>
        ))}

        {endPage < totalPages && (
          <>
            {endPage < totalPages - 1 && <span className="ellipsis">...</span>}
            <button
              data-testid={`page-${totalPages}`}
              onClick={() => onPageChange(totalPages)}
              className={currentPage === totalPages ? 'active' : ''}
            >
              {totalPages}
            </button>
          </>
        )}
      </div>

      <button
        data-testid="next-btn"
        onClick={handleNext}
        disabled={!canNext}
        className="btn btn-pagination"
        aria-label="Next page"
      >
        Next
      </button>

      <span data-testid="page-info" className="page-info">
        Page {currentPage} of {totalPages}
      </span>
    </nav>
  );
};
