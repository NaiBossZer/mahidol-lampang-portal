import type { ReactNode } from "react";

type WorkspaceKind = "activities" | "surveys";

export function AdminWorkspaceFrame({ children }: { kind: WorkspaceKind; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 lg:px-8">
      {children}
    </div>
  );
}
