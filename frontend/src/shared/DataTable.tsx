import {
  createColumnHelper,
  createSortedRowModel,
  metaHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import { memo, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { matches } from "./search";
import { Block, Loaded } from "./states";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnMeta: metaHelper<{ width: string; right?: boolean }>(),
});

const words = new Intl.Collator("en-US", { sensitivity: "base", numeric: true });

/** Numbers by size, everything else as words. Plain dates sort correctly as words. */
function byMeaning(a: Row<typeof features, any>, b: Row<typeof features, any>, column: string) {
  const [left, right] = [a.getValue<unknown>(column), b.getValue<unknown>(column)];
  return typeof left === "number" && typeof right === "number" ? left - right : words.compare(String(left), String(right));
}

type Record = { id: number; name: string };

export type Columns<T extends Record> = ColumnDef<typeof features, T, any>[];

/** Makes a table's columns: `column<Deal>()("Value", (deal) => deal.value_cents, { ... })`. */
export function column<T extends Record>() {
  const helper = createColumnHelper<typeof features, T>();
  return (
    title: string,
    /** What the column is sorted by. Empty values come last in both directions. */
    value: (row: T) => string | number | null,
    { show, width, right }: { show?: (row: T) => ReactNode; width: string; right?: boolean },
  ): Columns<T>[number] =>
    helper.accessor((row) => value(row) ?? undefined, {
      id: title,
      header: title,
      cell: ({ row }) => (show ? show(row.original) : value(row.original)),
      sortFn: byMeaning,
      sortUndefined: "last",
      sortDescFirst: false,
      meta: { width, right },
    });
}

type Props<T extends Record> = {
  label: string;
  query: { data: T[] | undefined; error: unknown; refetch: () => unknown };
  columns: Columns<T>;
  /** The texts that the search looks at. */
  searched: (row: T) => (string | null)[];
  /** Shown beside the search box, together with `keep`, which rows it keeps. */
  filter?: ReactNode;
  keep?: (row: T) => boolean;
  empty: ReactNode;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
};

export function DataTable<T extends Record>({ query, ...props }: Props<T>) {
  return (
    <Loaded query={query} placeholder={<TablePlaceholder />}>
      {(rows) => (rows.length ? <Filled rows={rows} {...props} /> : <div className="rounded-[18px] bg-white">{props.empty}</div>)}
    </Loaded>
  );
}

const TablePlaceholder = () => (
  <>
    <Block className="mb-3.5 h-10 w-72" />
    <div className="grid gap-4 rounded-[18px] bg-white p-6">{Array.from({ length: 10 }, (_, row) => <Block key={row} className="h-6" />)}</div>
  </>
);

const everyRow = () => true;

function Filled<T extends Record>({ rows, label, columns, searched, filter, keep = everyRow, onEdit, onDelete }: Omit<Props<T>, "query" | "empty"> & { rows: T[] }) {
  const [typed, setTyped] = useState("");
  // Typing stays quick, and the rows follow. Both `useMemo` and `memo` below are needed for that:
  // without them every letter would draw all the rows again before it appears.
  const search = useDeferredValue(typed);
  const found = useMemo(() => rows.filter((row) => keep(row) && matches(search, searched(row))), [rows, keep, search, searched]);

  return (
    <>
      <div className="mb-3.5 flex items-center gap-4">
        <input
          type="search"
          aria-label={`Search ${label}`}
          placeholder="Search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="w-72 rounded-[9px] bg-white px-3.5 py-2.5 placeholder:text-soft"
        />
        {filter}
        <p role="status" className="ml-auto text-sm text-soft">
          <span className="num">{found.length}</span> of <span className="num">{rows.length}</span>
        </p>
      </div>
      {found.length ? <Rows {...{ rows: found, label, columns, onEdit, onDelete }} /> : <p className="rounded-[18px] bg-white px-6 py-14 text-center text-soft">Nothing matches. Try another search{filter ? " or filter" : ""}.</p>}
    </>
  );
}

type RowsProps<T extends Record> = { rows: T[] } & Pick<Props<T>, "label" | "columns" | "onEdit" | "onDelete">;

const ARROWS = { asc: "↑", desc: "↓" };

const Rows = memo(function Rows<T extends Record>({ rows, label, columns, onEdit, onDelete }: RowsProps<T>) {
  const table = useTable({
    features,
    data: rows,
    columns,
    getRowId: (row) => String(row.id),
    enableSortingRemoval: false,
    initialState: { sorting: [{ id: "Name", desc: false }] },
  });

  return (
    <div className="rounded-[18px] bg-white px-3 pt-1 pb-2">
      <table aria-label={label} className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                const { width, right } = header.column.columnDef.meta!;
                return (
                  <th key={header.id} style={{ width }} aria-sort={sorted === "asc" ? "ascending" : sorted ? "descending" : "none"} className={`px-2 py-2.5 ${right ? "text-right" : "text-left"}`}>
                    <button type="button" onClick={header.column.getToggleSortingHandler()} className={`max-w-full truncate rounded text-[13.5px] font-semibold hover:text-ink ${sorted ? "text-ink" : "text-soft"}`}>
                      {sorted && right && <span aria-hidden="true">{ARROWS[sorted]} </span>}
                      <table.FlexRender header={header} />
                      {sorted && !right && <span aria-hidden="true"> {ARROWS[sorted]}</span>}
                    </button>
                  </th>
                );
              })}
              <th className="w-[108px]"><span className="sr-only">Actions</span></th>
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="group">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className={`h-11 truncate px-2 group-hover:bg-page first:rounded-l-[10px] ${cell.column.columnDef.meta!.right ? "text-right" : ""}`}>
                  <table.FlexRender cell={cell} />
                </td>
              ))}
              <td className="rounded-r-[10px] px-2 text-right whitespace-nowrap group-hover:bg-page">
                <Button look="link" aria-label={`Edit ${row.original.name}`} onClick={() => onEdit(row.original)}>Edit</Button>
                <Button look="link-danger" className="ml-3" aria-label={`Delete ${row.original.name}`} onClick={() => onDelete(row.original)}>Delete</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}) as <T extends Record>(props: RowsProps<T>) => ReactNode;
