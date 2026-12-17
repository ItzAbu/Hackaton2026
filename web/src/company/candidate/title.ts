import { useEffect } from "react";
import { PRODUCT_NAME } from "../brand";

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ${PRODUCT_NAME}`;
  }, [title]);
}
