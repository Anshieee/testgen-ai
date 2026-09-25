import React, { useState, useMemo } from 'react';

interface Row {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'inactive' | 'pending';
  createdAt: string;
}

interface DataTableProps {
  data: Row[];
  onRowClick?: (row: Row) => void;
  onDelete?: (id: string) => void;
  sortBy?: 'name' | 'email' | 'status';
  filterStatus?: 'active' | 'inactive' | 'pending' | 'all';
}

export const DataTable: React.FC<DataTableProps> = ({
  data,
  onRowClick,
  onDelete,
  sortBy = 'name',
  filterStatus = 'all',
}) => {
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  const filteredData = useMemo(() => {
    return data.filter((row) =>
      filterStatus === 'all' ? true : row.status === filterStatus
    );
  }, [data, filterStatus]);

  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      const aVal = a[sortBy as keyof Row];
      const bVal = b[sortBy as keyof Row];
      return String(aVal).localeCompare(String(bVal));
    });
  }, [filteredData, sortBy]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedRows(new Set(sortedData.map((r) => r.id)));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleSelectRow = (id: string) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleDeleteSelected = () => {
    selectedRows.forEach((id) => {
      onDelete?.(id);
    });
    setSelectedRows(new Set());
  };

  return (
    <div data-testid="data-table" className="table-container">
      <div className="table-actions">
        <button
          data-testid="delete-selected-btn"
          onClick={handleDeleteSelected}
          disabled={selectedRows.size === 0}
          className="btn btn-danger"
        >
          Delete Selected ({selectedRows.size})
        </button>
      </div>

      <table data-testid="table">
        <thead>
          <tr>
            <th>
              <input
                data-testid="select-all-checkbox"
                type="checkbox"
                onChange={handleSelectAll}
                checked={selectedRows.size === sortedData.length && sortedData.length > 0}
              />
            </th>
            <th>Name</th>
            <th>Email</th>
            <th>Status</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {sortedData.map((row) => (
            <tr
              key={row.id}
              data-testid={`row-${row.id}`}
              onClick={() => onRowClick?.(row)}
              className={selectedRows.has(row.id) ? 'selected' : ''}
            >
              <td>
                <input
                  data-testid={`checkbox-${row.id}`}
                  type="checkbox"
                  checked={selectedRows.has(row.id)}
                  onChange={() => handleSelectRow(row.id)}
                  onClick={(e) => e.stopPropagation()}
                />
              </td>
              <td>{row.name}</td>
              <td>{row.email}</td>
              <td>
                <span data-testid={`status-${row.id}`} className={`status status-${row.status}`}>
                  {row.status}
                </span>
              </td>
              <td>{new Date(row.createdAt).toLocaleDateString()}</td>
              <td>
                <button
                  data-testid={`delete-btn-${row.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete?.(row.id);
                  }}
                  className="btn btn-small btn-danger"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {sortedData.length === 0 && (
        <div data-testid="empty-state" className="empty-state">
          No data available
        </div>
      )}
    </div>
  );
};
