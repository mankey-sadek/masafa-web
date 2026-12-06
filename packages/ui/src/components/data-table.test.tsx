import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "./data-table";

afterEach(cleanup);

const labels = {
  loading: "loading",
  empty: "empty",
  error: "error",
  retry: "retry",
  next: "next",
  previous: "previous",
  pageOf: (p: number, n: number) => `${p}/${n}`,
};

describe("DataTable", () => {
  it("renders rows and asks the parent for the next page", () => {
    const onPageChange = vi.fn();
    render(
      <DataTable
        columns={[{ accessorKey: "name", header: "Name" }]}
        data={[{ name: "A" }, { name: "B" }]}
        total={25}
        page={1}
        pageSize={10}
        onPageChange={onPageChange}
        labels={labels}
      />,
    );
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.getByText("1/3")).toBeTruthy();
    fireEvent.click(screen.getByText("next"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("shows the empty state", () => {
    render(
      <DataTable columns={[{ accessorKey: "name", header: "Name" }]} data={[]} total={0} page={1} pageSize={10} onPageChange={() => {}} labels={labels} />,
    );
    expect(screen.getByText("empty")).toBeTruthy();
  });
});
