"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { UploadRecord } from "@/lib/types";
import UploadPanel from "./upload-panel";

export default function DataWorkspace({ uploads, hasData }: { uploads: UploadRecord[]; hasData: boolean }) {
  const router = useRouter();
  const onChanged = useCallback(async () => {
    router.refresh();
  }, [router]);
  return <UploadPanel uploads={uploads} onChanged={onChanged} hasData={hasData} />;
}
