import { useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ArrowDownAZ, Check, Columns3, Download, Search } from 'lucide-react'
import { downloadText } from '../../lib/format'

export interface ColumnSpec<T extends object> {
  id: string
  header: string
  accessor?: keyof T
  cell?: (row: T) => React.ReactNode
  sortable?: boolean
  hidden?: boolean
}

function csvCell(value: unknown): string {
  const text =
    typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function DataTable<T extends object>({
  data,
  columns,
  label,
  filename = 'drpi-table.csv',
  searchable = true,
}: {
  data: T[]
  columns: ColumnSpec<T>[]
  label: string
  filename?: string
  searchable?: boolean
}) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [search, setSearch] = useState('')
  const [visibility, setVisibility] = useState<Record<string, boolean>>(
    Object.fromEntries(columns.map((column) => [column.id, !column.hidden])),
  )
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return data
    return data.filter((row) =>
      Object.values(row).some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(query),
      ),
    )
  }, [data, search])
  const definitions = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        accessorFn: (row) =>
          column.accessor
            ? row[column.accessor]
            : column.id in row
              ? row[column.id as keyof T]
              : '',
        header: column.header,
        enableSorting: column.sortable ?? true,
        cell: ({ row }) =>
          column.cell
            ? column.cell(row.original)
            : String(column.accessor ? (row.original[column.accessor] ?? 'Unavailable') : ''),
      })),
    [columns],
  )
  // TanStack Table deliberately exposes stateful callbacks that React Compiler cannot memoize.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filtered,
    columns: definitions,
    state: { sorting, columnVisibility: visibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const exportCsv = () => {
    const visible = columns.filter((column) => visibility[column.id] !== false)
    const rows = [
      visible.map((column) => csvCell(column.header)).join(','),
      ...filtered.map((row) =>
        visible
          .map((column) =>
            csvCell(column.accessor ? row[column.accessor] : row[column.id as keyof T]),
          )
          .join(','),
      ),
    ]
    downloadText(filename, rows.join('\n'), 'text/csv')
  }

  return (
    <div className="data-table">
      <div className="data-table__toolbar">
        {searchable && (
          <label className="search-field">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Filter {label}</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter rows…"
            />
          </label>
        )}
        <div className="data-table__actions">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button className="button button--quiet" type="button">
                <Columns3 size={15} aria-hidden="true" /> Columns
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="menu-content" align="end" sideOffset={6}>
                {columns.map((column) => (
                  <DropdownMenu.CheckboxItem
                    className="menu-item"
                    checked={visibility[column.id] !== false}
                    onCheckedChange={(checked) =>
                      setVisibility((current) => ({ ...current, [column.id]: Boolean(checked) }))
                    }
                    key={column.id}
                    onSelect={(event) => event.preventDefault()}
                  >
                    <DropdownMenu.ItemIndicator>
                      <Check size={14} />
                    </DropdownMenu.ItemIndicator>
                    {column.header}
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <button className="button button--quiet" type="button" onClick={exportCsv}>
            <Download size={15} aria-hidden="true" /> CSV
          </button>
        </div>
      </div>
      <div className="data-table__scroll">
        <table aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    scope="col"
                    key={header.id}
                    aria-sort={
                      header.column.getIsSorted() === 'asc'
                        ? 'ascending'
                        : header.column.getIsSorted() === 'desc'
                          ? 'descending'
                          : 'none'
                    }
                  >
                    {header.column.getCanSort() ? (
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowDownAZ size={13} aria-hidden="true" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
            {!table.getRowModel().rows.length && (
              <tr>
                <td colSpan={columns.length} className="data-table__empty">
                  No matching rows. Missing values remain unavailable.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="data-table__count">
        {filtered.length} of {data.length} rows
      </p>
    </div>
  )
}
