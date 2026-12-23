"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { readKept, writeKept } from "@/lib/kept";
import { isWide } from "./screen";

type Group = {
  open: string | null;
  setOpen: Dispatch<SetStateAction<string | null>>;
  /** Opens a panel unless the person has already opened or closed one. */
  openIfUntouched: (id: string) => void;
};

const PanelGroupContext = createContext<Group | null>(null);

/**
 * Lets at most one of the panels inside it be open, so the panels never cover
 * the whole model. On phones they all start closed.
 */
export function PanelGroup({
  defaultOpen,
  keepAs,
  children,
}: {
  defaultOpen?: string;
  /** Keeps the open panel after a reload under this name, such as a project. */
  keepAs?: string;
  children: ReactNode;
}) {
  const key = keepAs ? `panel:${keepAs}` : null;
  // The panel the person chose before a reload, on any screen.
  const [kept] = useState(() => {
    if (!key) return undefined;
    const value = readKept<unknown>(key, undefined);
    return typeof value === "string" || value === null ? value : undefined;
  });
  const [open, setOpenState] = useState<string | null>(() =>
    kept !== undefined ? kept : isWide() ? (defaultOpen ?? null) : null,
  );
  // Whether the person opened or closed a panel on this page. A restored
  // choice does not count, so a linked finding can still open its panel.
  const touched = useRef(false);
  // Lists such as clashes arrive after the panels, so until the person opens
  // or closes a panel, follow the default as it changes.
  // Also false once a panel opened by itself, such as a linked finding.
  const followDefault = useRef(kept === undefined);
  useEffect(() => {
    if (followDefault.current && isWide()) setOpenState(defaultOpen ?? null);
  }, [defaultOpen]);
  const setOpen = useCallback((next: SetStateAction<string | null>) => {
    touched.current = true;
    followDefault.current = false;
    setOpenState(next);
  }, []);
  // Keep what the person chose; defaults and automatic opens are not kept.
  useEffect(() => {
    if (key && touched.current) writeKept(key, open);
  }, [key, open]);
  const openIfUntouched = useCallback((id: string) => {
    if (touched.current) return;
    followDefault.current = false;
    setOpenState(id);
  }, []);
  const group = useMemo(
    () => ({ open, setOpen, openIfUntouched }),
    [open, setOpen, openIfUntouched],
  );
  return (
    <PanelGroupContext.Provider value={group}>
      {children}
    </PanelGroupContext.Provider>
  );
}

/**
 * Whether the panel `id` is open, and a way to open or close it. Outside a
 * PanelGroup each panel keeps its own state, open on wide screens.
 */
export function usePanelOpen(
  id: string,
): [boolean, (open: boolean) => void, () => void] {
  const group = useContext(PanelGroupContext);
  const [own, setOwn] = useState(isWide);
  const setGroupOpen = group?.setOpen;
  // Stable, so panels can use it in effects without running them again.
  const setOpen = useCallback(
    (open: boolean) => {
      if (!setGroupOpen) return setOwn(open);
      setGroupOpen((current) => (open ? id : current === id ? null : current));
    },
    [id, setGroupOpen],
  );
  const openIfUntouched = group?.openIfUntouched;
  // For opens the person did not ask for, such as a linked finding loading.
  const openAutomatically = useCallback(() => {
    if (openIfUntouched) openIfUntouched(id);
    else setOwn(true);
  }, [id, openIfUntouched]);
  return [group ? group.open === id : own, setOpen, openAutomatically];
}
